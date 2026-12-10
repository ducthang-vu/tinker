// The session cookie, for a server. A browser sends the page's cookies with each request to its
// own origin; native fetch on a server sends none, so a server-side request that acts for the user
// would arrive without them. This interceptor sends the page's cookies (PAGE_COOKIES) with each
// request to the page's own origin.
//
// Like the XSRF token, the cookies go only to the page's own origin, and never over a Cookie
// header the request already has. It is not a default: a server app provides it with
// HTTP_INTERCEPTORS.

import { DOCUMENT, inject } from "@tinker/core";
import type { HttpInterceptor } from "./interceptors.ts";
import { PAGE_COOKIES } from "./page-cookies.ts";
import { hasHeader, isOwnOrigin, pageWithUrl } from "./xsrf.ts";

/**
 * The interceptor that sends the page's cookies to the page's own origin. Provide it on a server:
 *
 * ```ts
 * provide(HTTP_INTERCEPTORS, { useFactory: cookieInterceptor });
 * ```
 *
 * @returns The interceptor; it passes the request on unchanged when there are no cookies to send.
 */
export function cookieInterceptor(): HttpInterceptor {
  const page = pageWithUrl(inject(DOCUMENT, { optional: true }));
  const cookies = inject(PAGE_COOKIES);
  return (request, next) => {
    const header = cookies();
    if (page === undefined || header === "" || hasHeader(request, "cookie")
      || !isOwnOrigin(request, page)) {
      return next(request);
    }
    return next(request.clone({ headers: { ...request.headers, cookie: header } }));
  };
}
