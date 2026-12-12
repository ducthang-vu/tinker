// HTTP's test helpers, for app tests: `import ... from "@tinker/http/testing"`. A test replaces
// the transport, HTTP_TRANSPORT, with an in-memory one, so no request leaves the test, and the
// backend and the interceptors still run as in the app. The in-memory transport records each
// request and keeps it pending until the test answers it; the test plays the server.
//
// The transport is provided before the fixture is built, so a request the component sends while
// it is created (a field `httpResource(...)`) is recorded too. The harness holds no state: it
// reads the transport of its fixture, so it finds such a request when it is made afterwards.

import type { Fixture } from "@tinker/testing";
import { provide, type Provider } from "@tinker/core";
import { HTTP_PROVIDERS } from "./index.ts";
import { HTTP_TRANSPORT, isBodyInit, type HttpTransport } from "./lib/backend/backend.ts";
import { HttpRequest, type HttpParams } from "./lib/backend/request.ts";

/** What a test answers a request with: the status (200 by default) and the headers. */
export interface TestResponseInit {
  readonly status?: number;
  readonly headers?: Readonly<Record<string, string>> | undefined;
}

/** A request the code under test sent, waiting for the test to answer it. */
export interface TestRequest {
  /**
   * The request as it was sent: after the interceptors, with a JSON body parsed back. Its context
   * is empty, since a context is never sent.
   */
  readonly request: HttpRequest;
  /** Whether the caller aborted the request: a cancelled request is no longer pending. */
  readonly cancelled: boolean;
  /**
   * Answer with `body`: what fetch takes as a body (a string, a `Blob`, an `ArrayBuffer`, ...)
   * is sent as it is, `undefined` is an empty body, and anything else is JSON. A status that is
   * not 2xx is an `HttpError` for the caller.
   */
  respond(body?: unknown, init?: TestResponseInit): void;
  /** Fail the request as the network does: the transport rejects with `error`. */
  fail(error: Error): void;
}

/** The in-memory transport: it records each call as a pending `TestRequest`. */
export interface MemoryTransport extends HttpTransport {
  /** The requests sent and not yet answered or cancelled, in the order they were sent. */
  pending(): readonly TestRequest[];
}

/**
 * What a request is sent with. A field left out takes any value; each one given must match.
 */
export interface RequestShape {
  /** The verb, exactly: `"POST"`. */
  readonly method?: string;
  /** The URL, as a URL `RequestMatch` is matched. */
  readonly url?: string;
  /** Headers the request has, among others. Names are matched in any case, values exactly. */
  readonly headers?: Readonly<Record<string, string>>;
  /** The body, equal by content: a JSON body is compared as data, any other body by identity. */
  readonly body?: unknown;
}

/**
 * Which requests a lookup takes: a URL, a shape (the verb, URL, headers and body), or a predicate.
 * A URL without a query matches the path, whatever the params; a URL with one matches the path and
 * the query, exactly.
 */
export type RequestMatch = string | RequestShape | ((request: HttpRequest) => boolean);

/** One request the in-memory transport holds, until it is answered, failed or aborted. */
class Pending implements TestRequest {
  private done = false;
  private aborted = false;

  /**
   * The pending request.
   *
   * @param request The request as it was sent.
   * @param settle Resolves or rejects the transport's promise, and drops the request.
   */
  constructor(
    readonly request: HttpRequest,
    private readonly settle: (outcome: () => Response) => void,
  ) {}

  /**
   * Whether the caller aborted the request.
   *
   * @returns `true` once the request's signal is aborted.
   */
  get cancelled(): boolean {
    return this.aborted;
  }

  /**
   * Answers the request with `body`, as `TestRequest.respond` says.
   *
   * @param body The body of the response.
   * @param init The status and headers of the response.
   */
  respond(body?: unknown, init: TestResponseInit = {}): void {
    this.finish(() => responseOf(body, init));
  }

  /**
   * Fails the request as the network does.
   *
   * @param error What the transport rejects with.
   */
  fail(error: Error): void {
    this.finish(() => {
      throw error;
    });
  }

  /**
   * Marks the request aborted, and rejects it with `reason`.
   *
   * @param reason The abort reason of the request's signal.
   */
  abort(reason: unknown): void {
    this.aborted = true;
    this.finish(() => {
      throw reason;
    });
  }

  /**
   * Settles the request once.
   *
   * @param outcome Returns the response, or throws the failure.
   * @throws Error when the request was already answered, failed or cancelled.
   */
  private finish(outcome: () => Response): void {
    if (this.done) {
      throw new Error(`${describe(this.request)} was already answered, failed or cancelled`);
    }
    this.done = true;
    this.settle(outcome);
  }
}

/**
 * The response a test answers with.
 *
 * @param body What fetch takes as a body is sent as it is, `undefined` as an empty body, anything
 *   else as JSON.
 * @param init The status (200 by default) and headers.
 * @returns The response.
 */
function responseOf(body: unknown, init: TestResponseInit): Response {
  const status = init.status ?? 200;
  if (body === undefined || isBodyInit(body)) {
    return new Response(body ?? null, { status, headers: init.headers ?? {} });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...init.headers },
  });
}

/**
 * The request the backend sent, read back from what fetch takes.
 *
 * @param url The URL.
 * @param init The verb, headers and body, as the backend serialized them.
 * @returns The request, with a JSON body parsed back.
 */
function requestOf(url: string, init: RequestInit): HttpRequest {
  const [path, query] = splitQuery(url);
  const headers = Object.fromEntries(new Headers(init.headers));
  const method = init.method ?? "GET";
  const raw = init.body ?? undefined;
  const isJson = (headers["content-type"] ?? "").includes("application/json");
  const body = typeof raw === "string" && isJson ? JSON.parse(raw) : raw;
  return new HttpRequest(method, path, { params: paramsOf(query), headers, body });
}

/**
 * A URL cut at its query.
 *
 * @param url The URL as it was sent.
 * @returns The URL before the `?`, and the query after it (`""` when there is none).
 */
function splitQuery(url: string): [string, string] {
  const at = url.indexOf("?");
  return at === -1 ? [url, ""] : [url.slice(0, at), url.slice(at + 1)];
}

/**
 * The params of a query, decoded: one value by name, or the values of a repeated name.
 *
 * @param query The query, without its `?`.
 * @returns The params.
 */
function paramsOf(query: string): HttpParams {
  const search = new URLSearchParams(query);
  return Object.fromEntries([...new Set(search.keys())]
    .map((name) => {
      const values = search.getAll(name);
      return [name, values.length === 1 ? values[0] as string : values];
    }));
}

/**
 * Whether a request is at `url`: its path when `url` has no query, its path and query when it
 * has one.
 *
 * @param url The URL to match.
 * @returns The predicate.
 */
function matchesUrl(url: string): (request: HttpRequest) => boolean {
  return url.includes("?")
    ? (request) => request.urlWithParams === url
    : (request) => request.url === url;
}

/**
 * Whether two values are equal as data: arrays and plain objects by their content, anything else
 * by identity (`Object.is`).
 *
 * @param a A value.
 * @param b The other value.
 * @returns `true` when they are equal.
 */
function equalData(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => equalData(item, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length
      && keys.every((key) => Object.hasOwn(b, key) && equalData(a[key], b[key]));
  }
  return Object.is(a, b);
}

/**
 * Whether a value is a plain object: made by a literal or `JSON.parse`, not by a class.
 *
 * @param value The value.
 * @returns `true` for a plain object.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Whether a request has what `shape` gives: each field given must match.
 *
 * @param shape The verb, URL, headers and body to match.
 * @returns The predicate.
 */
function matchesShape(shape: RequestShape): (request: HttpRequest) => boolean {
  const sent = Object.entries(shape.headers ?? {});
  const checks: readonly ((request: HttpRequest) => boolean)[] = [
    (request) => shape.method === undefined || request.method === shape.method,
    (request) => shape.url === undefined || matchesUrl(shape.url)(request),
    (request) =>
      sent.every(([name, value]) => headerOf(request, name) === value),
    (request) => !("body" in shape) || equalData(request.body, shape.body),
  ];
  return (request) => checks.every((check) => check(request));
}

/**
 * A header of a request, by a name in any case.
 *
 * @param request The request.
 * @param name The header's name.
 * @returns Its value, or `undefined` when the request does not have it.
 */
function headerOf(request: HttpRequest, name: string): string | undefined {
  const wanted = name.toLowerCase();
  return Object.entries(request.headers)
    .find(([key]) => key.toLowerCase() === wanted)?.[1];
}

/**
 * The predicate of a match.
 *
 * @param match A URL, a shape, or a predicate.
 * @returns The predicate.
 */
function acceptsOf(match: RequestMatch): (request: HttpRequest) => boolean {
  if (typeof match === "function") {
    return match;
  }
  return typeof match === "string" ? matchesUrl(match) : matchesShape(match);
}

/**
 * A match, as an error message names it.
 *
 * @param match A URL, a shape, or a predicate.
 * @returns The URL, e.g. `/api/todos`; the shape, e.g. `POST any URL with body {"title":"Milk"}`;
 *   or `the predicate`.
 */
function nameOf(match: RequestMatch): string {
  if (typeof match === "function") {
    return "the predicate";
  }
  if (typeof match === "string") {
    return match;
  }
  const headers = match.headers === undefined ? "" : ` with headers ${JSON.stringify(match.headers)}`;
  const body = "body" in match ? ` with body ${JSON.stringify(match.body)}` : "";
  return `${match.method ?? "any verb"} ${match.url ?? "any URL"}${headers}${body}`;
}

/**
 * The request, as an error message names it.
 *
 * @param request The request.
 * @returns Its verb and URL, e.g. `GET /api/todos`.
 */
function describe(request: HttpRequest): string {
  return `${request.method} ${request.urlWithParams}`;
}

/**
 * An in-memory transport. Each call is recorded and stays pending until the test answers it;
 * when the caller aborts, the call rejects with the abort reason and is no longer pending.
 *
 * @returns The transport, to provide under `HTTP_TRANSPORT`.
 */
export function memoryTransport(): MemoryTransport {
  const pending: Pending[] = [];
  const send: HttpTransport = (url, init) =>
    new Promise<Response>((resolve, reject) => {
      const signal = init.signal ?? undefined;
      const onAbort = () => entry.abort(signal?.reason);
      const entry = new Pending(requestOf(url, init), (outcome) => {
        pending.splice(pending.indexOf(entry), 1);
        signal?.removeEventListener("abort", onAbort);
        try {
          resolve(outcome());
        } catch (failure) {
          reject(failure);
        }
      });
      pending.push(entry);
      signal?.addEventListener("abort", onAbort);
      if (signal?.aborted) {
        onAbort();
      }
    });
  return Object.assign(send, { pending: (): readonly TestRequest[] => [...pending] });
}

/**
 * The HTTP providers with a new in-memory transport in place of fetch. Pass them to
 * `TestBed.providers(...)`, or to an injector. Each call makes its own transport, so two
 * fixtures never share pending requests.
 *
 * @returns The providers.
 */
export function provideHttpTesting(): Provider[] {
  // An injector keeps the first provider of a token, so the transport goes before the defaults.
  return [provide(HTTP_TRANSPORT, { useValue: memoryTransport() }), ...HTTP_PROVIDERS];
}

/**
 * A harness over a fixture of an app whose HTTP runs over an in-memory transport (see
 * `provideHttpTesting`): it finds the pending requests, answers them, and waits for the app to
 * render the answer.
 */
export class HttpTestingHarness<T extends object> {
  /**
   * The harness over `fixture`.
   *
   * @param fixture The fixture of the app under test.
   */
  constructor(private readonly fixture: Fixture<T>) {}

  /**
   * The in-memory transport of the fixture.
   *
   * @returns The transport.
   */
  private get transport(): MemoryTransport {
    return this.fixture.get(HTTP_TRANSPORT) as MemoryTransport;
  }

  /**
   * Every pending request that `match` takes, in the order they were sent.
   *
   * @param match A URL, a shape (the verb, URL, headers and body), or a predicate over the request.
   * @returns The requests: one or more.
   * @throws Error when no pending request matches. The message lists the pending requests.
   */
  expect(match: RequestMatch): readonly TestRequest[] {
    const accepts = acceptsOf(match);
    const found = this.transport.pending()
      .filter((entry) => accepts(entry.request));
    if (found.length === 0) {
      throw new Error(`No pending request matches ${nameOf(match)}; pending: ${this.listed()}.`
        + " If an interceptor delays the send, await fixture.whenStable() first.");
    }
    return found;
  }

  /**
   * The one pending request that `match` takes.
   *
   * @param match A URL, a shape (the verb, URL, headers and body), or a predicate over the request.
   * @returns The request.
   * @throws Error when no pending request matches, or more than one does. The message lists the
   *   pending requests.
   */
  expectOne(match: RequestMatch): TestRequest {
    const [first, ...others] = this.expect(match);
    if (others.length > 0) {
      throw new Error(`${others.length + 1} pending requests match ${nameOf(match)}; pending: ${this.listed()}.`);
    }
    return first as TestRequest;
  }

  /**
   * The pending requests, as an error message lists them.
   *
   * @returns Their verbs and URLs, e.g. `GET /a, POST /b`, or `none`.
   */
  private listed(): string {
    return this.transport.pending()
      .map((entry) => describe(entry.request))
      .join(", ") || "none";
  }

  /**
   * Waits for the requests sent so far, answers the one `match` takes with `body`, and waits
   * until the app has rendered the answer.
   *
   * @param match A URL, a shape (the verb, URL, headers and body), or a predicate over the request.
   * @param body The body of the response, as `TestRequest.respond` takes it.
   * @param init The status and headers of the response.
   */
  async respond(match: RequestMatch, body?: unknown, init?: TestResponseInit): Promise<void> {
    await this.fixture.whenStable();
    this.expectOne(match)
      .respond(body, init);
    await this.fixture.whenStable();
    this.fixture.detectChanges();
  }

  /**
   * Checks that the test answered every request the app sent.
   *
   * @throws Error when a request is still pending, naming each one.
   */
  verify(): void {
    const left = this.transport.pending();
    if (left.length > 0) {
      const listed = left.map((entry) => describe(entry.request))
        .join(", ");
      throw new Error(`${left.length} requests were not answered: ${listed}`);
    }
  }
}
