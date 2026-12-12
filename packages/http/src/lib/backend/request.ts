// What an HTTP request is, and what a response is. A request is a class: its constructor fills
// in what a caller leaves out (no headers, no body, an empty context), so everything after it,
// the interceptors included, reads every field with no check. A request never changes: an
// interceptor that changes one passes `request.clone({ ... })` on, which keeps every field it
// does not replace, the context too. A response is plain data.

import { HttpContext } from "./context.ts";

/**
 * How the body of a response is read. `"auto"` parses it when its content type is JSON
 * (`application/json`, or any `+json` type such as `application/problem+json`), gives the text
 * otherwise, and `undefined` when it is empty. The others read it as a string, a `Blob` or an
 * `ArrayBuffer`, whatever its content type. `"stream"` leaves it unread: the body is a
 * `ReadableStream` of its bytes, which the client reads as chunks.
 */
export type HttpResponseType = "auto" | "text" | "blob" | "arrayBuffer" | "stream";

/** A value of a query parameter: a number or a boolean is sent as its text. */
export type HttpParamValue = string | number | boolean;

/**
 * The query parameters of a request, by name: one value, several (sent as repeated keys), or
 * `undefined`, which leaves the parameter out.
 */
export type HttpParams = Readonly<
  Record<string, HttpParamValue | readonly HttpParamValue[] | undefined>
>;

/**
 * What fetch takes besides the verb, the headers, the body and the signal, which the backend
 * sets: these cannot override them.
 */
export interface HttpFetchOptions {
  /** Whether cookies are sent: `"include"` sends them to another origin too. */
  readonly credentials?: RequestCredentials;
  readonly cache?: RequestCache;
  readonly mode?: RequestMode;
  readonly redirect?: RequestRedirect;
  readonly referrerPolicy?: ReferrerPolicy;
  /** Whether the request may outlive the page, e.g. a report sent as the page closes. */
  readonly keepalive?: boolean;
}

/** The options of a request: the verb and URL are given separately. */
export interface RequestOptions {
  /** The query parameters, encoded and added to the URL when the request is sent. */
  readonly params?: HttpParams | undefined;
  /** The headers to send. A JSON body sets `content-type` unless one is given here. */
  readonly headers?: Readonly<Record<string, string>> | undefined;
  /**
   * The body. What fetch takes as a body (a string, a `Blob`, `FormData`, `URLSearchParams`, an
   * `ArrayBuffer` or a view of one, a `ReadableStream`) is sent as it is; anything else as JSON.
   */
  readonly body?: unknown | undefined;
  /** How the body of the response is read; `"auto"` when it is not given. */
  readonly responseType?: HttpResponseType | undefined;
  /** What fetch takes besides the verb, headers, body and signal: credentials, cache, ... */
  readonly fetchOptions?: HttpFetchOptions | undefined;
  /**
   * How long the request may take, in milliseconds, from the send to the end of the body (to the
   * response head when `responseType` is `"stream"`: the body is then read after it). Past it,
   * the request is aborted and fails with a TimeoutError. No limit when it is not given.
   */
  readonly timeout?: number | undefined;
  /** What the interceptors know about the request, beyond what is sent. It is never sent. */
  readonly context?: HttpContext | undefined;
}

/** What `clone` replaces: any field of a request. */
export interface HttpRequestUpdate extends RequestOptions {
  readonly method?: string | undefined;
  readonly url?: string | undefined;
}

/** A request, as the backend and the interceptors receive it. It never changes. */
export class HttpRequest {
  /** The query parameters; empty when none are given. */
  readonly params: HttpParams;
  /** The headers to send; empty when none are given. */
  readonly headers: Readonly<Record<string, string>>;
  /** The body; `undefined` when there is none. */
  readonly body: unknown;
  /** How the body of the response is read; `"auto"` when none is given. */
  readonly responseType: HttpResponseType;
  /** The fetch options; empty when none are given. */
  readonly fetchOptions: HttpFetchOptions;
  /** How long the request may take, in milliseconds; `undefined` for no limit. */
  readonly timeout: number | undefined;
  /** What the interceptors know about the request; an empty context when none is given. */
  readonly context: HttpContext;

  /**
   * The request.
   *
   * @param method The verb. Any token is sent as given: HTTP methods are case-sensitive and open.
   * @param url The URL, as written: the params are added to it when the request is sent.
   * @param options The params, the headers, the body, the response type, the fetch options, the
   *   timeout and the context, each of which may be left out.
   */
  constructor(
    readonly method: string,
    readonly url: string,
    options: RequestOptions = {},
  ) {
    this.params = options.params ?? {};
    this.headers = options.headers ?? {};
    this.body = options.body;
    this.responseType = options.responseType ?? "auto";
    this.fetchOptions = options.fetchOptions ?? {};
    this.timeout = options.timeout;
    this.context = options.context ?? new HttpContext();
  }

  /**
   * The URL the transport is sent: the URL with the params encoded and added, after a `?`, or
   * after an `&` when the URL already has a query, and before a `#fragment`. A param whose value
   * is `undefined` is left out, and one with several values is sent as repeated keys.
   *
   * @returns The URL with its params.
   */
  get urlWithParams(): string {
    const query = new URLSearchParams(Object.entries(this.params)
      .flatMap(([name, value]) => [value ?? []].flat()
        .map((one): [string, string] => [name, String(one)])))
      .toString();
    if (query === "") {
      return this.url;
    }
    const at = this.url.indexOf("#");
    const [base, fragment] = at === -1 ? [this.url, ""] : [this.url.slice(0, at), this.url.slice(at)];
    return `${base}${base.includes("?") ? "&" : "?"}${query}${fragment}`;
  }

  /**
   * A request with the fields of `update`, and this one's for the rest. A `body` key that is
   * `undefined` removes the body; any other field left `undefined` is kept.
   *
   * @param update The fields to replace.
   * @returns The new request; this one is unchanged.
   */
  clone(update: HttpRequestUpdate = {}): HttpRequest {
    return new HttpRequest(update.method ?? this.method, update.url ?? this.url, {
      params: update.params ?? this.params,
      headers: update.headers ?? this.headers,
      body: "body" in update ? update.body : this.body,
      responseType: update.responseType ?? this.responseType,
      fetchOptions: update.fetchOptions ?? this.fetchOptions,
      timeout: update.timeout ?? this.timeout,
      context: update.context ?? this.context,
    });
  }
}

/** A response: its status, its headers, and its body, parsed when it is JSON. */
export interface HttpResponse<T = unknown> {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: T;
}
