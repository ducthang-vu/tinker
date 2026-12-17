// The backend: what callers inject to send a request. It runs the interceptors (see
// interceptors.ts) around the transport, and the transport is one instance: native fetch,
// under HTTP_TRANSPORT. A test replaces the transport, and the interceptors still run.
// A request always has a context (see request.ts), and the context is never sent.

import { inject, Injectable, InjectionToken, PendingTasks, TIMER_SCHEDULER, type Task } from "@tinker/core";
import { HTTP_INTERCEPTORS, type HttpOutcome } from "./interceptors.ts";
import type { HttpRequest, HttpResponse, HttpResponseType } from "./request.ts";
import { attempt, defaultTimerScheduler, flatMap, fromPromise, succeed, fail, timeout, Left, Right, match, toError, type Either } from "@tinker/functional";

/** The transport: what sends one request. Native fetch is the one instance. */
export type HttpTransport = (url: string, init: RequestInit) => Promise<Response>;

/** The transport, a token so a test can replace it. */
export const HTTP_TRANSPORT = new InjectionToken<HttpTransport>("HTTP_TRANSPORT");

/**
 * A response whose status is not 2xx: the request was sent, and the server refused it. Its
 * message names the request and the status, e.g. `GET /api/todos: HTTP 404`.
 */
export class HttpError extends Error {
  /**
   * The error.
   *
   * @param response The response, with its status, headers and body.
   * @param request The request the server refused, as the transport sent it.
   */
  constructor(
    readonly response: HttpResponse<unknown>,
    readonly request: HttpRequest,
  ) {
    super(`${request.method} ${request.urlWithParams}: HTTP ${response.status}`);
    this.name = "HttpError";
  }
}

/** The token callers inject to send a request: the backend, FetchHttpBackend. */
export const HTTP_BACKEND = new InjectionToken<FetchHttpBackend>("HTTP_BACKEND");

/**
 * The backend every request goes through: the interceptors run in order around the transport.
 * Callers inject HTTP_BACKEND, which is this class.
 */
@Injectable()
export class FetchHttpBackend {
  private readonly transport = inject(HTTP_TRANSPORT);
  private readonly interceptors = inject(HTTP_INTERCEPTORS);
  // A request is pending work while it runs, so a server waits for it before it reads the page.
  private readonly pending = inject(PendingTasks, { optional: true });
  // What a request's timeout waits with: the app's TIMER_SCHEDULER, or setTimeout in an injector
  // that has none (one made without the engine).
  private readonly timers = inject(TIMER_SCHEDULER, { optional: true }) ?? defaultTimerScheduler;

  /** Send `request` through the interceptors. Cancelling the task aborts the transport. */
  handle(request: HttpRequest): HttpOutcome {
    const chain = this.interceptors.reduceRight<(request: HttpRequest) => HttpOutcome>(
      (next, interceptor) => (current) => interceptor(current, next),
      (current) => this.send(current),
    );
    return chain(request);
  }

  /**
   * Sends `request` with the transport, reads the body, and limits both to the request's timeout.
   *
   * @param request The request, after the interceptors.
   * @returns The response; an HttpError for a status that is not 2xx; a TimeoutError past the
   *   timeout, which aborts the request.
   */
  private send(request: HttpRequest): HttpOutcome {
    const sent = flatMap(
      fromPromise(async (signal) => {
        const done = this.pending?.add();
        try {
          const init = serialize(request);
          const response = await this.transport(request.urlWithParams, {
            ...request.fetchOptions,
            ...init,
            signal,
          });
          return {
            status: response.status,
            headers: Object.fromEntries(response.headers),
            body: await READERS[request.responseType](response, request),
          } satisfies HttpResponse;
        } finally {
          done?.();
        }
      }),
      (response) =>
        response.status >= 200 && response.status < 300
          ? succeed(response)
          : fail(new HttpError(response, request)),
    );
    return request.timeout === undefined ? sent : timeout(sent, request.timeout, this.timers);
  }
}

/**
 * Whether fetch sends `body` as it is: a string, a Blob, FormData, URLSearchParams, an
 * ArrayBuffer or a view of one, or a stream. fetch sets the content type of FormData (with its
 * boundary) and of URLSearchParams itself.
 *
 * @privateAPI The backend's and the test transport's; an app does not need it.
 *
 * @param body The body of a request.
 * @returns `true` when the body is sent as it is, `false` when it is sent as JSON.
 */
export function isBodyInit(body: unknown): body is BodyInit {
  return typeof body === "string"
    || body instanceof Blob
    || body instanceof FormData
    || body instanceof URLSearchParams
    || body instanceof ArrayBuffer
    || ArrayBuffer.isView(body)
    || body instanceof ReadableStream;
}

/**
 * The RequestInit for a request: its verb, headers and body, as fetch takes them.
 *
 * @param request The request.
 * @returns What fetch takes: a body fetch knows as it is, any other as JSON.
 */
function serialize(request: HttpRequest): RequestInit {
  const headers: Record<string, string> = { ...request.headers };
  const { body } = request;
  if (body === undefined) {
    return { method: request.method, headers };
  }
  if (isBodyInit(body)) {
    return { method: request.method, headers, body };
  }
  if (!hasHeader(headers, "content-type")) {
    headers["content-type"] = "application/json";
  }
  return { method: request.method, headers, body: JSON.stringify(body) };
}

/** Whether `headers` has `name`, whatever the case of the name. */
function hasHeader(headers: Readonly<Record<string, string>>, name: string): boolean {
  return Object.keys(headers)
    .some((key) => key.toLowerCase() === name);
}

/**
 * Whether a content type is JSON: `application/json`, or a `+json` type such as
 * `application/problem+json`, whatever its parameters and case.
 *
 * @param contentType The content type of a response, or `""` when it has none.
 * @returns `true` when the body is JSON.
 */
export function isJson(contentType: string): boolean {
  const mime = contentType
    .replace(/;.*$/su, "")
    .trim()
    .toLowerCase();
  return mime === "application/json" || mime.endsWith("+json");
}

/**
 * The body of a response read as `"auto"` says: parsed when it is JSON, the text otherwise,
 * undefined when empty. The body of a response that is not 2xx that is not valid JSON is its
 * text, so the caller still gets the HttpError with the status.
 *
 * @param response The response.
 * @param request The request, which the error names.
 * @returns The body.
 * @throws Error when a 2xx response says it is JSON and is not valid JSON.
 */
async function readAuto(response: Response, request: HttpRequest): Promise<unknown> {
  const text = await response.text();
  if (text === "") {
    return undefined;
  }
  if (!isJson(response.headers.get("content-type") ?? "")) {
    return text;
  }
  return match(parseJson(text), {
    Right: (value) => value,
    Left: (cause) => {
      if (!response.ok) {
        return text;
      }
      throw new Error(`The body of ${request.method} ${request.urlWithParams} is not valid JSON`, {
        cause,
      });
    },
  });
}

/**
 * Parses a JSON text: the value, or the parse failure as a Left.
 *
 * @param text The text of a body.
 * @returns The value as a Right, or the SyntaxError the parse threw as a Left.
 */
const parseJson: (text: string) => Either<unknown, Error> = attempt(
  (text: string): unknown => JSON.parse(text),
);

/** How each response type reads a body. */
const READERS: Readonly<
  Record<HttpResponseType, (response: Response, request: HttpRequest) => Promise<unknown>>
> = {
  auto: readAuto,
  text: (response) => response.text(),
  blob: (response) => response.blob(),
  arrayBuffer: (response) => response.arrayBuffer(),
  // Not read: the body is handed on as the stream fetch gives it (null when there is none).
  stream: async (response) => response.body,
};
