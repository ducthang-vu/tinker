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
 * `ArrayBuffer`, whatever its content type.
 */
export type HttpResponseType = "auto" | "text" | "blob" | "arrayBuffer";

/** The options of a request: the verb and URL are given separately. */
export interface RequestOptions {
  /** The headers to send. A JSON body sets `content-type` unless one is given here. */
  readonly headers?: Readonly<Record<string, string>>;
  /**
   * The body. What fetch takes as a body (a string, a `Blob`, `FormData`, `URLSearchParams`, an
   * `ArrayBuffer` or a view of one, a `ReadableStream`) is sent as it is; anything else as JSON.
   */
  readonly body?: unknown;
  /** How the body of the response is read; `"auto"` when it is not given. */
  readonly responseType?: HttpResponseType;
  /** What the interceptors know about the request, beyond what is sent. It is never sent. */
  readonly context?: HttpContext;
}

/** What `clone` replaces: any field of a request. */
export interface HttpRequestUpdate extends RequestOptions {
  readonly method?: string;
  readonly url?: string;
}

/** A request, as the backend and the interceptors receive it. It never changes. */
export class HttpRequest {
  /** The headers to send; empty when none are given. */
  readonly headers: Readonly<Record<string, string>>;
  /** The body; `undefined` when there is none. */
  readonly body: unknown;
  /** How the body of the response is read; `"auto"` when none is given. */
  readonly responseType: HttpResponseType;
  /** What the interceptors know about the request; an empty context when none is given. */
  readonly context: HttpContext;

  /**
   * The request.
   *
   * @param method The verb. Any token is sent as given: HTTP methods are case-sensitive and open.
   * @param url The URL.
   * @param options The headers, the body, the response type and the context, each of which may
   *   be left out.
   */
  constructor(
    readonly method: string,
    readonly url: string,
    options: RequestOptions = {},
  ) {
    this.headers = options.headers ?? {};
    this.body = options.body;
    this.responseType = options.responseType ?? "auto";
    this.context = options.context ?? new HttpContext();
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
      headers: update.headers ?? this.headers,
      body: "body" in update ? update.body : this.body,
      responseType: update.responseType ?? this.responseType,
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
