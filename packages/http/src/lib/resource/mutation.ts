// HTTP mutations: one factory per verb. Each makes a `mutation` whose mutator sends a request
// through HTTP_BACKEND, so the interceptors apply. The input of a call is the body (POST, PUT,
// PATCH) or only used for the URL (DELETE). The result is the body of the response.

import { inject, type Task, type Mutation, type MutationOptions, mutation } from "@tinker/core";
import { HTTP_BACKEND, type HttpError } from "../backend/backend.ts";
import type { HttpContext } from "../backend/context.ts";
import {
  HttpRequest,
  type HttpFetchOptions,
  type HttpParams,
  type HttpResponseType,
} from "../backend/request.ts";
import type { Either } from "@tinker/functional";
import { parsedBody } from "../backend/body.ts";

/** The URL of a call: fixed, or built from the input of the call. */
export type HttpUrl<I> = string | ((input: I) => string);

/** The query parameters of a call: fixed, or built from the input of the call. */
export type HttpMutationParams<I> = HttpParams | ((input: I) => HttpParams);

export interface HttpMutationOptions<T, U, I = unknown> extends MutationOptions<T, U> {
  /** Query parameters of every call: fixed, or built from the input, like the URL. */
  readonly params?: HttpMutationParams<I> | undefined;
  /** Headers sent with every call of the mutation. */
  readonly headers?: Readonly<Record<string, string>> | undefined;
  /** The context of every call of the mutation, for the interceptors. */
  readonly context?: HttpContext | undefined;
  /** How the body of each response is read; `"auto"` when it is not given. */
  readonly responseType?: HttpResponseType | undefined;
  /** The fetch options of every call: credentials, cache, ... */
  readonly fetchOptions?: HttpFetchOptions | undefined;
  /**
   * How long each call may take, in milliseconds. Past it, the request is aborted, and the call
   * fails with a TimeoutError.
   */
  readonly timeout?: number | undefined;
  /**
   * Checks the body of each response: a Right holding the result, or a Left holding why it was
   * refused, which makes the call fail. Without it the body is taken as `T` without a check.
   */
  readonly parse?: ((body: unknown) => Either<T, Error>) | undefined;
}

/** POST: the input is the JSON body. */
export function httpPost<I, T = unknown, U = unknown>(
  url: HttpUrl<I>,
  options: HttpMutationOptions<T, U, I> = {},
): Mutation<I, T, HttpError | Error> {
  return httpMutation<I, T, U>("POST", url, (input) => input, options);
}

/** PUT: the input is the JSON body. */
export function httpPut<I, T = unknown, U = unknown>(
  url: HttpUrl<I>,
  options: HttpMutationOptions<T, U, I> = {},
): Mutation<I, T, HttpError | Error> {
  return httpMutation<I, T, U>("PUT", url, (input) => input, options);
}

/** PATCH: the input is the JSON body. */
export function httpPatch<I, T = unknown, U = unknown>(
  url: HttpUrl<I>,
  options: HttpMutationOptions<T, U, I> = {},
): Mutation<I, T, HttpError | Error> {
  return httpMutation<I, T, U>("PATCH", url, (input) => input, options);
}

/** DELETE: no body; the input is only used to build the URL. */
export function httpDelete<I, T = unknown, U = unknown>(
  url: HttpUrl<I>,
  options: HttpMutationOptions<T, U, I> = {},
): Mutation<I, T, HttpError | Error> {
  return httpMutation<I, T, U>("DELETE", url, () => undefined, options);
}

/**
 * The shared shape of the verbs. Call it where the injector is available, since it takes
 * HTTP_BACKEND from there.
 */
function httpMutation<I, T, U>(
  method: string,
  url: HttpUrl<I>,
  bodyOf: (input: I) => unknown,
  options: HttpMutationOptions<T, U, I>,
): Mutation<I, T, HttpError | Error> {
  const backend = inject(HTTP_BACKEND);
  const { params, headers, context, responseType, fetchOptions, timeout, parse, ...mutationOptions }
    = options;
  return mutation<I, T, HttpError | Error, U>(
    (input) => {
      const request = new HttpRequest(method, typeof url === "string" ? url : url(input), {
        params: typeof params === "function" ? params(input) : params,
        headers,
        body: bodyOf(input),
        responseType,
        fetchOptions,
        timeout,
        context,
      });
      return parsedBody<T>(backend.handle(request), request, parse);
    },
    mutationOptions,
  );
}
