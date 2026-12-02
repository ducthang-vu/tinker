// httpResource: a resource whose loader is a read. The read is a URL (a GET), or a request
// whose verb is GET or QUERY: a resource only reads, and the verbs that change the server are
// the mutations' (mutation.ts). A function is read by the loader, so a signal it reads sends the
// request again, and the request in progress is cancelled, which aborts it. The value is the
// response body; a failure is in `error`.

import { inject, type Resource, resource } from "@tinker/core";
import { HTTP_BACKEND, type HttpError } from "../backend/backend.ts";
import type { HttpContext } from "../backend/context.ts";
import { HttpRequest } from "../backend/request.ts";
import { map } from "@tinker/functional";

/** The headers of a request, by name. */
type HeaderMap = Readonly<Record<string, string>>;

/** A read a resource sends: a GET has no body, a QUERY has one. */
export type HttpResourceRequest
  = | {
    readonly method: "GET";
    readonly url: string;
    readonly headers?: HeaderMap;
    readonly body?: undefined;
    readonly context?: HttpContext;
  }
  | {
    readonly method: "QUERY";
    readonly url: string;
    readonly headers?: HeaderMap;
    readonly body: unknown;
    readonly context?: HttpContext;
  };

/** What a resource reads: a URL (a GET), or a function of one or of a request. */
export type HttpResourceSource = string | (() => string | HttpResourceRequest | undefined);

export interface HttpResourceOptions<T> {
  /** The value before the first successful response. */
  readonly default: T;
  /** Whether the request waits for the first `reload()` instead of running at creation. */
  readonly lazy?: boolean;
  /** Headers sent with every request; a request's own headers win over them. */
  readonly headers?: HeaderMap;
  /** The context of every request, for the interceptors; a request's own context wins over it. */
  readonly context?: HttpContext;
}

/**
 * A resource of the body of a read. Call it where the injector is available (a field of a
 * component, or a service), since it takes HTTP_BACKEND from there. A URL is sent as a GET.
 * When the function returns `undefined`, nothing is sent: the value is kept and the state is
 * "idle".
 *
 * @param source The URL, or a function of the URL or of a GET or QUERY request.
 * @param options The default value, whether to wait for `reload()`, and headers for every request.
 * @returns The resource.
 */
export function httpResource<T = unknown>(
  source: HttpResourceSource,
  options: HttpResourceOptions<T>,
): Resource<T, HttpError | Error> {
  const backend = inject(HTTP_BACKEND);
  const { headers, context, ...resourceOptions } = options;
  const read = typeof source === "string" ? () => source : source;
  return resource<T, HttpError | Error>(
    () => {
      const current = read();
      return current === undefined
        ? undefined
        : map(
            backend.handle(toRequest(current, headers, context)),
            (response) => response.body as T,
          );
    },
    resourceOptions,
  );
}

/**
 * The request the backend sends for a read.
 *
 * @param read A URL, sent as a GET, or a GET or QUERY request.
 * @param headers The headers of every request, under the request's own.
 * @param context The context of every request, when the request has none of its own.
 * @returns The request.
 */
function toRequest(
  read: string | HttpResourceRequest,
  headers: HeaderMap | undefined,
  context: HttpContext | undefined,
): HttpRequest {
  const request: HttpResourceRequest = typeof read === "string" ? { method: "GET", url: read } : read;
  return new HttpRequest(request.method, request.url, {
    headers: { ...headers, ...request.headers },
    body: request.body,
    context: request.context ?? context,
  });
}
