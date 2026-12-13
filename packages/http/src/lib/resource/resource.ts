// httpResource: a resource whose loader is a read. A resource is only for reading data, and its
// request must be idempotent, since it is sent again when a signal changes. The read is a URL (a
// GET), or a request: GET and QUERY are the usual verbs, and another verb is the app developer's
// call for a request that only reads, as a GraphQL POST. A request that changes data is a mutation
// (mutation.ts), never a resource. A function is read by the loader, so a signal it reads sends
// the request again, and the request in progress is cancelled, which aborts it. The value is the
// response body; a failure is in `error`.

import { inject, type Resource, resource, type Task } from "@tinker/core";
import { Left, Right, type Either, Stream, subscribe, use } from "@tinker/functional";
import { HTTP_BACKEND, type HttpError } from "../backend/backend.ts";
import type { HttpContext } from "../backend/context.ts";
import {
  HttpRequest,
  type HttpFetchOptions,
  type HttpParams,
  type HttpResponseType,
} from "../backend/request.ts";
import { parsedBody, type StreamedBody, streamedBody } from "../backend/body.ts";

/** The failures of a request: an HTTP error, or any other error. */
type Failure = HttpError | Error;
import { serverRender, unsettled, viaTransfer } from "./transfer.ts";

/**
 * The chunks of a streamed body, as they are, and the default as the end in place of the response's
 * head: a stream with no chunk still settles with the default. A failure of the body stays the end.
 *
 * @param body The streamed body: its chunks, then its head.
 * @param fallback The value the stream ends with when it succeeds.
 * @returns A stream of the same chunks, ending with `fallback` or with the body's failure.
 */
function withDefaultEnd<T>(body: StreamedBody, fallback: T): Stream<Uint8Array, T, Failure> {
  return Stream.from<Uint8Array, T, Failure>((sink) =>
    subscribe(body, {
      next: (chunk) => sink.next(chunk),
      end: (result) => use(result, {
        Left: (failure) => sink.end(Left.of(failure)),
        Right: () => sink.end(Right.of(fallback)),
      }),
    }));
}

/** The headers of a request, by name. */
type HeaderMap = Readonly<Record<string, string>>;

/**
 * A read a resource sends. It must only read data and be idempotent: GET and QUERY are the usual
 * verbs, and another verb is the app developer's call for a request that only reads, as a GraphQL
 * POST. A request that changes data is a mutation. The body is sent as JSON like any other.
 */
export interface HttpResourceRequest {
  readonly method: string;
  readonly url: string;
  readonly params?: HttpParams | undefined;
  readonly headers?: HeaderMap | undefined;
  readonly body?: unknown | undefined;
  readonly timeout?: number | undefined;
  readonly context?: HttpContext | undefined;
}

/** What a resource reads: a URL (a GET), or a function of one or of a request. */
export type HttpResourceSource = string | (() => string | HttpResourceRequest | undefined);

export interface HttpResourceOptions<T> {
  /** The value before the first successful response. */
  readonly default: T;
  /** Whether the request waits for the first `reload()` instead of running at creation. */
  readonly lazy?: boolean;
  /** Query parameters sent with every request; a request's own params win over them. */
  readonly params?: HttpParams;
  /** Headers sent with every request; a request's own headers win over them. */
  readonly headers?: HeaderMap;
  /** The context of every request, for the interceptors; a request's own context wins over it. */
  readonly context?: HttpContext;
  /** How the body of each response is read; `"auto"` when it is not given. */
  readonly responseType?: HttpResponseType;
  /** The fetch options of every request: credentials, cache, ... */
  readonly fetchOptions?: HttpFetchOptions;
  /**
   * How long each request may take, in milliseconds; a request's own timeout wins over it. Past
   * it, the request is aborted, and the resource fails with a TimeoutError.
   */
  readonly timeout?: number;
  /**
   * Checks the body of each response: a Right holding the value, or a Left holding why it was
   * refused, which makes the read fail. Without it the body is taken as `T` without a check.
   */
  readonly parse?: (body: unknown) => Either<T, Error>;
  /**
   * What a server render does with the request (nothing changes without a server):
   *
   * - `"transfer"`, the default: the server loads it and hands the response it accepted to the
   *   browser, whose first load of the same request takes it instead of sending the request. The
   *   key is the request: its verb, URL, params and body. The response is readable in the page's
   *   source.
   * - `"skip"`: the server does not send it, and the resource stays `"loading"` there, with its
   *   default, without holding up the render. The browser sends it.
   *
   * Only a response type of `"auto"` or `"text"` can be handed over: with another, the default
   * is `"skip"`, and `"transfer"` is an error in development mode.
   */
  readonly ssr?: HttpResourceSsr;
}

/** What a server render does with a resource's request: hand its response over, or skip it. */
export type HttpResourceSsr = "transfer" | "skip";

/**
 * A resource of the body of a read. Call it where the injector is available (a field of a
 * component, or a service), since it takes HTTP_BACKEND from there. A URL is sent as a GET.
 * When the function returns `undefined`, nothing is sent: the value is kept and the state is
 * "idle".
 *
 * With `responseType: "stream"` the value is each chunk of the body as it arrives, as bytes, and
 * `default` is the value of a body with no chunks (see `httpResource` for the stream's rules).
 *
 * @param source The URL, or a function of the URL or of a request, with any verb.
 * @param options The default value, whether to wait for `reload()`, what every request sends, and
 *   the check of each body.
 * @returns The resource.
 */
export function httpResource(
  source: HttpResourceSource,
  options: Omit<HttpResourceOptions<Uint8Array>, "parse" | "responseType"> & {
    readonly responseType: "stream";
  },
): Resource<Uint8Array, HttpError | Error>;
export function httpResource<T = unknown>(
  source: HttpResourceSource,
  options: HttpResourceOptions<T> & { readonly responseType?: Exclude<HttpResponseType, "stream"> },
): Resource<T, HttpError | Error>;
export function httpResource<T = unknown>(
  source: HttpResourceSource,
  options: HttpResourceOptions<T>,
): Resource<T, HttpError | Error> {
  const backend = inject(HTTP_BACKEND);
  const {
    params,
    headers,
    context,
    responseType,
    fetchOptions,
    timeout,
    parse,
    ssr,
    ...resourceOptions
  } = options;
  const { store, skip } = serverRender(ssr, responseType);
  const defaults: RequestDefaults = {
    params,
    headers,
    context,
    responseType,
    fetchOptions,
    timeout,
  };
  const read = typeof source === "string" ? () => source : source;
  const send = (
    request: HttpRequest,
  ): Task<T, HttpError | Error> | Stream<T, unknown, HttpError | Error> =>
    request.responseType === "stream"
      // The items are chunks: the overload types the value as bytes, which the cast hides here.
      ? (withDefaultEnd(streamedBody(backend.handle(request)), options.default) as unknown as
          Stream<
            T,
            unknown,
        HttpError | Error
          >)
      : skip
        ? unsettled<T>()
        : store === undefined
          ? parsedBody<T>(backend.handle(request), request, parse)
          : viaTransfer<T>(store, request, () => backend.handle(request), parse);
  return resource<T, HttpError | Error>(
    () => {
      const current = read();
      return current === undefined ? undefined : send(toRequest(current, defaults));
    },
    resourceOptions,
  );
}

/** What the options give every request of a resource. */
interface RequestDefaults {
  readonly params?: HttpParams | undefined;
  readonly headers?: HeaderMap | undefined;
  readonly context?: HttpContext | undefined;
  readonly responseType?: HttpResponseType | undefined;
  readonly fetchOptions?: HttpFetchOptions | undefined;
  readonly timeout?: number | undefined;
}

/**
 * The request the backend sends for a read.
 *
 * @param read A URL, sent as a GET, or a request with any verb.
 * @param defaults The params and headers (under the request's own), the context (when the request
 *   has none of its own), the response type and the fetch options of every request, and the
 *   timeout (when the request has none of its own).
 * @returns The request.
 */
function toRequest(read: string | HttpResourceRequest, defaults: RequestDefaults): HttpRequest {
  const request: HttpResourceRequest = typeof read === "string" ? { method: "GET", url: read } : read;
  return new HttpRequest(request.method, request.url, {
    params: { ...defaults.params, ...request.params },
    headers: { ...defaults.headers, ...request.headers },
    body: request.body,
    responseType: defaults.responseType,
    fetchOptions: defaults.fetchOptions,
    timeout: request.timeout ?? defaults.timeout,
    context: request.context ?? defaults.context,
  });
}
