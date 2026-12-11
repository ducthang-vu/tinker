// The public entry point for HTTP. Apps inject HttpClient, which sends through HTTP_BACKEND; the
// backend runs the interceptors (HTTP_INTERCEPTORS) around the transport (HTTP_TRANSPORT: native
// fetch). A test replaces the transport, so no request leaves the test.

import { type Provider, provide } from "@tinker/core";
import { FetchHttpBackend, HTTP_BACKEND, HTTP_TRANSPORT } from "./lib/backend/backend.ts";
import { HTTP_INTERCEPTORS } from "./lib/backend/interceptors.ts";
import { xsrfInterceptor } from "./lib/backend/xsrf.ts";
import { fetchTransport } from "./lib/backend/fetch-transport.ts";
import { browserPageCookies, PAGE_COOKIES } from "./lib/backend/page-cookies.ts";
export { cookieInterceptor } from "./lib/backend/session-cookie.ts";
export { PAGE_COOKIES } from "./lib/backend/page-cookies.ts";
import { HttpClient } from "./lib/client/client.ts";

export { FetchHttpBackend, HTTP_BACKEND, HTTP_TRANSPORT, HttpError } from "./lib/backend/backend.ts";
export type { HttpTransport } from "./lib/backend/backend.ts";
export { HttpContext, HttpContextToken } from "./lib/backend/context.ts";
export { HTTP_INTERCEPTORS } from "./lib/backend/interceptors.ts";
export { HttpClient } from "./lib/client/client.ts";
export type { HttpClientOptions, HttpClientRequestOptions } from "./lib/client/client.ts";
export { httpResource } from "./lib/resource/resource.ts";
export type {
  HttpResourceOptions,
  HttpResourceRequest,
  HttpResourceSource,
  HttpResourceSsr,
} from "./lib/resource/resource.ts";
export { httpDelete, httpPatch, httpPost, httpPut } from "./lib/resource/mutation.ts";
export type { HttpMutationOptions, HttpMutationParams, HttpUrl } from "./lib/resource/mutation.ts";
export type { HttpInterceptor, HttpOutcome } from "./lib/backend/interceptors.ts";
export { HttpRequest } from "./lib/backend/request.ts";
export { HTTP_XSRF_CONFIG } from "./lib/backend/xsrf.ts";
export type { HttpXsrfConfig } from "./lib/backend/xsrf.ts";
export type {
  HttpFetchOptions,
  HttpParams,
  HttpParamValue,
  HttpRequestUpdate,
  HttpResponse,
  HttpResponseType,
  RequestOptions,
} from "./lib/backend/request.ts";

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
