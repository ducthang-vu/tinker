// A timeout for every request, opt in: `providers: [...HTTP_PROVIDERS, ...provideTimeout(10_000)]`.
// It is an interceptor that gives a request with no timeout of its own the default one, so a
// timeout set on a call, a resource or a mutation wins over it. The backend applies the timeout.

import { provide, type Provider } from "@tinker/core";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "./interceptors.ts";

/**
 * A timeout for every request that does not set its own. Past it, the request is aborted and
 * fails with a TimeoutError.
 *
 * @param milliseconds How long a request may take, from the send to the end of the body.
 * @returns The providers, to give with HTTP_PROVIDERS.
 */
export function provideTimeout(milliseconds: number): readonly Provider[] {
  const withDefault: HttpInterceptor = (request, next) =>
    next(request.timeout === undefined ? request.clone({ timeout: milliseconds }) : request);
  return [provide(HTTP_INTERCEPTORS, { useValue: withDefault })];
}
