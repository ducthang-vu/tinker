// XSRF protection, on by default. A server that keeps its session in a cookie can be sent a
// request that changes data by a page on another site, since the browser sends the cookie with
// it. Against that, the server sets a cookie the page can read (XSRF-TOKEN), and rejects a request
// that changes data unless it carries the same value in a header (X-XSRF-TOKEN): another site
// cannot read the cookie, so it cannot set the header. This interceptor is the client's part: it
// copies the cookie into the header.
//
// It adds the header only when the cookie is there, only on a verb that changes data, only to the
// page's own origin (so the token never goes to another site), and never over a header the
// request already has. HTTP_XSRF_CONFIG renames the cookie and the header, or turns it off.

import { DEV_MODE, DEV_WARNING, DOCUMENT, inject, InjectionToken } from "@tinker/core";
import type { HttpInterceptor } from "./interceptors.ts";
import { PAGE_COOKIES } from "./page-cookies.ts";
import type { HttpRequest } from "./request.ts";

/** How the XSRF interceptor works; every field has a default. */
export interface HttpXsrfConfig {
  /** Whether the header is added at all; `true` by default. */
  readonly enabled?: boolean;
  /** The cookie the server sets; `"XSRF-TOKEN"` by default. */
  readonly cookieName?: string;
  /** The header the token is sent in; `"X-XSRF-TOKEN"` by default. */
  readonly headerName?: string;
}

/**
 * The configuration of the XSRF interceptor. When it is not provided, every field has its default.
 * For a server that names them differently:
 *
 * ```ts
 * const names = { cookieName: "csrftoken", headerName: "X-CSRFToken" };
 * provide(HTTP_XSRF_CONFIG, { useValue: names });
 * ```
 */
export const HTTP_XSRF_CONFIG = new InjectionToken<HttpXsrfConfig>("HTTP_XSRF_CONFIG");

/** The verbs that only read, so they need no token. */
const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS", "QUERY"]);

/**
 * The XSRF interceptor, configured by HTTP_XSRF_CONFIG when it is provided. Call it where the
 * injector is available: HTTP_PROVIDERS provides it with `useFactory`.
 *
 * @returns The interceptor; one that only passes the request on when the config turns it off.
 */
export function xsrfInterceptor(): HttpInterceptor {
  const config = inject(HTTP_XSRF_CONFIG, { optional: true }) ?? {};
  // Without a page there is no origin to check, so no token is sent. A document with no URL (a
  // server DOM such as linkedom) is treated as having no page. The cookies come from PAGE_COOKIES.
  const page = pageWithUrl(inject(DOCUMENT, { optional: true }));
  const cookies = inject(PAGE_COOKIES);
  const { enabled = true, cookieName = "XSRF-TOKEN", headerName = "X-XSRF-TOKEN" } = config;
  if (!enabled) {
    return (request, next) => next(request);
  }
  // In development, a write that goes out with no token is reported, since the server will reject
  // it. A write to another origin is not reported, as it never gets a token.
  const dev = inject(DEV_MODE, { optional: true }) === true;
  const warn = inject(DEV_WARNING, { optional: true })
    ?? ((message: string) => console.warn(message));
  return (request, next) => {
    const token = page && needsToken(request, headerName, page)
      ? cookieOf(cookies(), cookieName)
      : undefined;
    if (dev && token === undefined && isWrite(request) && !hasHeader(request, headerName)
      && (page === undefined || isOwnOrigin(request, page))) {
      warn(`XSRF: ${request.method} ${request.url} is sent with no ${cookieName} token. `
        + "Give the server's document the request's cookies, as on a server.");
    }
    return next(token === undefined
      ? request
      : request.clone({ headers: { ...request.headers, [headerName]: token } }));
  };
}

/**
 * The document, when it can say what URL the page has.
 *
 * @param document The document the app provides, if any.
 * @returns The document, or `undefined` when it is absent or has no URL string.
 */
export function pageWithUrl(document: Document | null | undefined): Document | undefined {
  return document && typeof document.URL === "string" ? document : undefined;
}

/**
 * Whether a request should carry the token: it changes data, goes to the page's own origin, and
 * does not set the header itself.
 *
 * @param request The request.
 * @param headerName The header of the token.
 * @param page The document of the page, for its origin.
 * @returns `true` when the token is added.
 */
function needsToken(request: HttpRequest, headerName: string, page: Document): boolean {
  return isWrite(request) && !hasHeader(request, headerName) && isOwnOrigin(request, page);
}

/**
 * Whether a request changes data, so it needs a token.
 *
 * @param request The request.
 * @returns `true` for any verb other than the reading ones.
 */
export function isWrite(request: HttpRequest): boolean {
  return !SAFE_METHODS.has(request.method);
}

/**
 * Whether the request already has a header, whatever the case of its name.
 *
 * @param request The request.
 * @param name The header's name.
 * @returns `true` when the request sets it.
 */
export function hasHeader(request: HttpRequest, name: string): boolean {
  const wanted = name.toLowerCase();
  return Object.keys(request.headers)
    .some((key) => key.toLowerCase() === wanted);
}

/**
 * Whether a request goes to the page's own origin, so the page's cookies may be sent with it.
 *
 * @param request The request.
 * @param page The document of the page.
 * @returns `true` when the request's URL, resolved against the page, has the page's origin.
 */
export function isOwnOrigin(request: HttpRequest, page: Document): boolean {
  return new URL(request.url, page.baseURI).origin === new URL(page.URL).origin;
}

/**
 * The value of a cookie.
 *
 * @param cookies The cookies of the page, as `document.cookie` gives them.
 * @param name The cookie's name.
 * @returns Its decoded value, or `undefined` when the page has no such cookie, or it is empty.
 */
function cookieOf(cookies: string, name: string): string | undefined {
  const value = cookies.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  return value === undefined || value === "" ? undefined : decodeURIComponent(value);
}
