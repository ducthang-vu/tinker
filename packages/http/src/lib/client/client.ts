// HttpClient: the service an app injects to send a request and get its body. `request` sends any
// verb; `get`, `delete`, `query`, `post`, `put` and `patch` are `request` with the verb filled in,
// and the last four take the body as an argument. Each returns a Task: nothing is sent until it is
// run, and cancelling it aborts the request. The requests go through HTTP_BACKEND, so the
// interceptors apply.
//
// A call gives the body of the response; with `observe: "response"` it gives the whole response,
// its status and headers too. `parse` checks the body, and the value's type comes from it.

import { inject, Injectable, type Task } from "@tinker/core";
import { map, type Either } from "@tinker/functional";
import { HTTP_BACKEND, type HttpError } from "../backend/backend.ts";
import { parsedResponse } from "../backend/body.ts";
import { HttpRequest, type HttpResponse, type RequestOptions } from "../backend/request.ts";

/** The options of a call of a verb: what a request takes but its body, and what the call gives. */
export interface HttpClientOptions<T> extends Omit<RequestOptions, "body"> {
  /**
   * Checks the body of the response: a Right holding the value, or a Left holding why it was
   * refused, which makes the call fail. Without it the body is taken as `T` without a check.
   */
  readonly parse?: (body: unknown) => Either<T, Error>;
  /** What the call gives: the body (the default), or the whole response, status and headers too. */
  readonly observe?: "body" | "response";
}

/** The options of `request`: those of a verb, and the body, since the verb may take one. */
export interface HttpClientRequestOptions<T> extends HttpClientOptions<T> {
  /** The body, sent as `RequestOptions.body` says. */
  readonly body?: unknown;
}

/** What a call fails with: an HttpError for a status that is not 2xx, an Error otherwise. */
type Failure = HttpError | Error;

/** Sends requests through HTTP_BACKEND and gives their bodies, or their responses. */
@Injectable()
export class HttpClient {
  private readonly backend = inject(HTTP_BACKEND);

  /**
   * Sends a request with any verb.
   *
   * @param method The verb, sent as given.
   * @param url The URL; `params` are added to it.
   * @param options The body, what the request sends besides, the check of the response body, and
   *   what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  request<T = unknown>(
    method: string,
    url: string,
    options?: HttpClientRequestOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  request<T = unknown>(
    method: string,
    url: string,
    options: HttpClientRequestOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  request<T>(
    method: string,
    url: string,
    options: HttpClientRequestOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> {
    return this.send(method, url, options);
  }

  /**
   * Sends a GET.
   *
   * @param url The URL; `params` are added to it.
   * @param options What the request sends, the check of the response body, and what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  get<T = unknown>(
    url: string,
    options?: HttpClientOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  get<T = unknown>(
    url: string,
    options: HttpClientOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  get<T>(url: string, options: HttpClientOptions<T> = {}): Task<T | HttpResponse<T>, Failure> {
    return this.send("GET", url, options);
  }

  /**
   * Sends a DELETE, with no body: `request("DELETE", url, { body })` sends one.
   *
   * @param url The URL; `params` are added to it.
   * @param options What the request sends, the check of the response body, and what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  delete<T = unknown>(
    url: string,
    options?: HttpClientOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  delete<T = unknown>(
    url: string,
    options: HttpClientOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  delete<T>(url: string, options: HttpClientOptions<T> = {}): Task<T | HttpResponse<T>, Failure> {
    return this.send("DELETE", url, options);
  }

  /**
   * Sends a QUERY: a read whose question is the body.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  query<T = unknown>(
    url: string,
    body: unknown,
    options?: HttpClientOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  query<T = unknown>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  query<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> {
    return this.send("QUERY", url, { ...options, body });
  }

  /**
   * Sends a POST.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  post<T = unknown>(
    url: string,
    body: unknown,
    options?: HttpClientOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  post<T = unknown>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  post<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> {
    return this.send("POST", url, { ...options, body });
  }

  /**
   * Sends a PUT.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  put<T = unknown>(
    url: string,
    body: unknown,
    options?: HttpClientOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  put<T = unknown>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  put<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> {
    return this.send("PUT", url, { ...options, body });
  }

  /**
   * Sends a PATCH.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   * @returns The body of the response, or the whole response with `observe: "response"`.
   */
  patch<T = unknown>(
    url: string,
    body: unknown,
    options?: HttpClientOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  patch<T = unknown>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  patch<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> {
    return this.send("PATCH", url, { ...options, body });
  }

  /**
   * The shared step of every verb: builds the request, sends it, and checks the body.
   *
   * @param method The verb.
   * @param url The URL.
   * @param options The options of `request`.
   * @returns The body, or the whole response when `observe` is `"response"`.
   */
  private send<T>(
    method: string,
    url: string,
    options: HttpClientRequestOptions<T>,
  ): Task<T | HttpResponse<T>, Failure> {
    const { parse, observe = "body", ...sent } = options;
    const request = new HttpRequest(method, url, sent);
    const response = parsedResponse(this.backend.handle(request), request, parse);
    return observe === "response" ? response : map(response, (whole) => whole.body);
  }
}
