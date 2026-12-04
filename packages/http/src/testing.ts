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
  readonly headers?: Readonly<Record<string, string>>;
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
  /**
   * Answers each request `accepts` takes with `body`: the pending ones now, and each one sent
   * later as it is sent. When several standing answers take a request, the last one set wins.
   *
   * @param accepts Which requests the answer is for.
   * @param body The body of the response, as `TestRequest.respond` takes it.
   * @param init The status and headers of the response.
   */
  answer(accepts: (request: HttpRequest) => boolean, body?: unknown, init?: TestResponseInit): void;
}

/** The verb and the URL a request is sent with; either can be left out, to take any. */
export interface RequestShape {
  readonly method?: string;
  /** Matched as a URL `RequestMatch` is. */
  readonly url?: string;
}

/**
 * Which requests a lookup takes: a predicate, a verb and a URL, or a URL. A URL without a query
 * matches the path, whatever the params; a URL with one matches the path and the query, exactly.
 */
export type RequestMatch = string | RequestShape | ((request: HttpRequest) => boolean);

/** A standing answer: which requests it is for, and the response they get. */
interface Standing {
  readonly accepts: (request: HttpRequest) => boolean;
  readonly body: unknown;
  readonly init: TestResponseInit;
}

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
    return new Response(body ?? null, { status, headers: init.headers });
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
 * Whether a request has the verb and the URL of `shape`.
 *
 * @param shape The verb and the URL; a field left out takes any.
 * @returns The predicate.
 */
function matchesShape(shape: RequestShape): (request: HttpRequest) => boolean {
  const url = shape.url === undefined ? () => true : matchesUrl(shape.url);
  const method = (request: HttpRequest) =>
    shape.method === undefined || request.method === shape.method;
  return (request) => method(request) && url(request);
}

/**
 * The predicate of a match.
 *
 * @param match A URL, a verb and a URL, or a predicate.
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
 * @param match A URL, a verb and a URL, or a predicate.
 * @returns The URL, e.g. `/api/todos`; the verb and URL, e.g. `GET any URL`; or `the predicate`.
 */
function nameOf(match: RequestMatch): string {
  if (typeof match === "function") {
    return "the predicate";
  }
  return typeof match === "string"
    ? match
    : `${match.method ?? "any verb"} ${match.url ?? "any URL"}`;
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
  const standing: Standing[] = [];
  const answerOf = (request: HttpRequest) =>
    [...standing]
      .reverse()
      .find((one) => one.accepts(request));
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
        return;
      }
      const ready = answerOf(entry.request);
      if (ready !== undefined) {
        entry.respond(ready.body, ready.init);
      }
    });
  const answer = (
    accepts: (request: HttpRequest) => boolean,
    body?: unknown,
    init: TestResponseInit = {},
  ): void => {
    standing.push({ accepts, body, init });
    pending.filter((entry) => accepts(entry.request))
      .forEach((entry) => entry.respond(body, init));
  };
  return Object.assign(send, { pending: (): readonly TestRequest[] => [...pending], answer });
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
   * The one pending request that `match` takes.
   *
   * @param match A URL, a verb and a URL, or a predicate over the request.
   * @returns The request.
   * @throws Error when no pending request matches, or more than one does. The message lists the
   *   pending requests.
   */
  expectOne(match: RequestMatch): TestRequest {
    const accepts = acceptsOf(match);
    const all = this.transport.pending();
    const found = all.filter((entry) => accepts(entry.request));
    if (found.length === 1) {
      return found[0] as TestRequest;
    }
    const listed = all.map((entry) => describe(entry.request))
      .join(", ") || "none";
    const wanted = nameOf(match);
    const problem = found.length === 0
      ? `No pending request matches ${wanted}`
      : `${found.length} pending requests match ${wanted}`;
    const hint = found.length === 0
      ? " If an interceptor delays the send, await fixture.whenStable() first."
      : "";
    throw new Error(`${problem}; pending: ${listed}.${hint}`);
  }

  /**
   * Checks that no pending request is one `match` takes.
   *
   * @param match A URL, a verb and a URL, or a predicate over the request.
   * @throws Error when a pending request matches, naming each one that does.
   */
  expectNone(match: RequestMatch): void {
    const accepts = acceptsOf(match);
    const found = this.transport.pending()
      .filter((entry) => accepts(entry.request));
    if (found.length > 0) {
      const listed = found.map((entry) => describe(entry.request))
        .join(", ");
      throw new Error(`Expected no pending request to match ${nameOf(match)}; found: ${listed}.`);
    }
  }

  /**
   * Answers every request `match` takes with `body`, from now on: the pending ones (after waiting
   * for the requests sent so far), and each one the app sends later, as it is sent. A later
   * `answer` for the same requests wins over an earlier one. Waits until the app has rendered the
   * answers.
   *
   * @param match A URL, a verb and a URL, or a predicate over the request.
   * @param body The body of each response, as `TestRequest.respond` takes it.
   * @param init The status and headers of each response.
   */
  async answer(match: RequestMatch, body?: unknown, init?: TestResponseInit): Promise<void> {
    await this.fixture.whenStable();
    this.transport.answer(acceptsOf(match), body, init);
    await this.fixture.whenStable();
    this.fixture.detectChanges();
  }

  /**
   * Waits for the requests sent so far, answers the one `match` takes with `body`, and waits
   * until the app has rendered the answer.
   *
   * @param match A URL, a verb and a URL, or a predicate over the request.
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
