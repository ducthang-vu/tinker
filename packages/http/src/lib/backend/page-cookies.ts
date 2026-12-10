// The page's cookies, as a Cookie header value. The XSRF interceptor reads the token from them, and
// the session cookie interceptor sends them. In a browser they come from the document; on a server
// they come from the request being answered, so the server provides PAGE_COOKIES itself.

import { DOCUMENT, inject, InjectionToken } from "@tinker/core";

/**
 * The page's cookies, read at each call: a function, because cookies change while the app runs.
 * The browser default reads the document (see HTTP_PROVIDERS). A server provides its own, from the
 * incoming request:
 *
 * ```ts
 * provide(PAGE_COOKIES, { useValue: () => request.headers.get("cookie") ?? "" });
 * ```
 */
export const PAGE_COOKIES = new InjectionToken<() => string>("PAGE_COOKIES");

/**
 * The browser's source of PAGE_COOKIES: the document the app provides, read at each call.
 *
 * @returns A function giving the page's cookies, or nothing when there is no document.
 */
export function browserPageCookies(): () => string {
  const page = inject(DOCUMENT, { optional: true });
  return () => page && typeof page.cookie === "string" ? page.cookie : "";
}
