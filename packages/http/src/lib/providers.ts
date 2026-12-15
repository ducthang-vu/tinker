// The providers an app adds to use HTTP: the defaults of each part of the client.

import { type Provider, provide } from "@tinker/core";
import { FetchHttpBackend, HTTP_BACKEND, HTTP_TRANSPORT } from "./backend/backend.ts";
import { HTTP_INTERCEPTORS } from "./backend/interceptors.ts";
import { xsrfInterceptor } from "./backend/xsrf.ts";
import { fetchTransport } from "./backend/fetch-transport.ts";
import { browserPageCookies, PAGE_COOKIES } from "./backend/page-cookies.ts";
import { HttpClient } from "./client/client.ts";

/**
 * The defaults: the client, the backend, native fetch as the transport (a relative URL resolved
 * against the page's base), and the XSRF interceptor (see HTTP_XSRF_CONFIG).
 */
export const HTTP_PROVIDERS: readonly Provider[] = [
  provide(HttpClient, { useClass: HttpClient }),
  provide(HTTP_BACKEND, { useClass: FetchHttpBackend }),
  provide(HTTP_TRANSPORT, { useFactory: fetchTransport }),
  provide(PAGE_COOKIES, { useFactory: browserPageCookies }),
  provide(HTTP_INTERCEPTORS, { useFactory: xsrfInterceptor }),
];
