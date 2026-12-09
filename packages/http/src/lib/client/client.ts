// HttpClient: the service an app injects to send a request and get its body. `request` sends any
// verb; `get`, `delete`, `query`, `post`, `put` and `patch` are `request` with the verb filled in,
// and the last four take the body as an argument. Each returns a Task: nothing is sent until it is
// run, and cancelling it aborts the request. The requests go through HTTP_BACKEND, so the
// interceptors apply.
//
// A call gives the body of the response; with `observe: "response"` it gives the whole response,
// its status and headers too. `parse` checks the body, and the value's type comes from it.
//
// With `responseType: "stream"` a call gives a Stream instead: each chunk of the body is an item,
// as it arrives, and the stream ends with the response's status and headers. Its items are not
// checked, so `parse` and `observe` do not apply. The Task is the call's outcome, so a status that
// is not 2xx, or a network failure before the body, ends the stream with its error. Cancelling the
// stream cancels the body.

import { inject, Injectable, type Task } from "@tinker/core";
import { map, Left, Right, run, Stream, toError, type Either } from "@tinker/functional";
import { HTTP_BACKEND, type HttpError } from "../backend/backend.ts";
import { parsedResponse } from "../backend/body.ts";
import {
  HttpRequest,
  type HttpResponse,
  type HttpResponseType,
  type RequestOptions,
} from "../backend/request.ts";

/** The options of the verbs: what a request takes but its body, and what the call gives. */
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

/** The response of a streamed call, without its body: the body's chunks are its items. */
type StreamedHead = Omit<HttpResponse, "body">;

/** The result of a streamed call: the body's chunks, then the response's status and headers. */
type StreamedBody = Stream<Uint8Array, StreamedHead, Failure>;

/** The response types of a call that gives a Task: every one but `"stream"`. */
type TaskResponseType = Exclude<HttpResponseType, "stream">;

/** The options of a call that gives a Task, which the response type of a stream may not take. */
type TaskOptions<T> = HttpClientOptions<T> & { readonly responseType?: TaskResponseType };

/** The options of a call that gives a Task, with the body that `request` takes. */
type TaskRequestOptions<T> = HttpClientRequestOptions<T> & {
  readonly responseType?: TaskResponseType;
};

/** The options of a streamed call: `responseType: "stream"`, and no check of the body. */
type StreamOptions = Omit<HttpClientOptions<never>, "parse" | "observe" | "responseType"> & {
  readonly responseType: "stream";
};

/** The options of a streamed `request`: those of a streamed call, and the body. */
type StreamRequestOptions = StreamOptions & { readonly body?: unknown };

/**
 * The stream of a streamed call's outcome: its chunks as they arrive, then the response's head. The
 * outcome's own failure (a status that is not 2xx, a network failure) ends the stream with it, and
 * cancelling the stream cancels both the outcome and the body.
 *
 * @param outcome The call's outcome, which gives the response with its body unread.
 * @returns A stream of the body's chunks, which ends with the response's status and headers.
 */
function streamed(outcome: Task<HttpResponse, Failure>): StreamedBody {
  return Stream.from<Uint8Array, StreamedHead, Failure>((sink) => {
    let cancelled = false;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const cancelOutcome = run(outcome, {
      ok: ({ body, ...head }) => {
        const chunks = body as ReadableStream<Uint8Array> | null;
        if (chunks === null) {
          sink.end(Right.of(head));
          return;
        }
        reader = chunks.getReader();
        void readChunks(reader, head);
      },
      error: (error) => sink.end(Left.of(error)),
    });
    /** Delivers each chunk as it arrives, then ends with the head, or with the read's failure. */
    const readChunks = async (
      source: ReadableStreamDefaultReader<Uint8Array>,
      head: StreamedHead,
    ) => {
      try {
        for (;;) {
          const { done, value } = await source.read();
          if (cancelled) {
            return;
          }
          if (done) {
            sink.end(Right.of(head));
            return;
          }
          sink.next(Right.of(value));
        }
      } catch (error) {
        if (!cancelled) {
          sink.end(Left.of(toError(error)));
        }
      }
    };
    return () => {
      cancelled = true;
      cancelOutcome();
      void reader?.cancel()
        .catch(() => undefined);
    };
  });
}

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
   *   what the call gives. With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  request(
    method: string,
    url: string,
    options: StreamRequestOptions,
  ): StreamedBody;
  request<T = unknown>(
    method: string,
    url: string,
    options?: TaskRequestOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  request<T = unknown>(
    method: string,
    url: string,
    options: TaskRequestOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  request<T>(
    method: string,
    url: string,
    options: HttpClientRequestOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send(method, url, options);
  }

  /**
   * Sends a GET.
   *
   * @param url The URL; `params` are added to it.
   * @param options What the request sends, the check of the response body, and what the call gives.
   *   With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  get(url: string, options: StreamOptions): StreamedBody;
  get<T = unknown>(
    url: string,
    options?: TaskOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  get<T = unknown>(
    url: string,
    options: TaskOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  get<T>(
    url: string,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send("GET", url, options);
  }

  /**
   * Sends a DELETE, with no body: `request("DELETE", url, { body })` sends one.
   *
   * @param url The URL; `params` are added to it.
   * @param options What the request sends, the check of the response body, and what the call gives.
   *   With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  delete(url: string, options: StreamOptions): StreamedBody;
  delete<T = unknown>(
    url: string,
    options?: TaskOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  delete<T = unknown>(
    url: string,
    options: TaskOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  delete<T>(
    url: string,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send("DELETE", url, options);
  }

  /**
   * Sends a QUERY: a read whose question is the body.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   *   With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  query(url: string, body: unknown, options: StreamOptions): StreamedBody;
  query<T = unknown>(
    url: string,
    body: unknown,
    options?: TaskOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  query<T = unknown>(
    url: string,
    body: unknown,
    options: TaskOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  query<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send("QUERY", url, { ...options, body });
  }

  /**
   * Sends a POST.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   *   With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  post(url: string, body: unknown, options: StreamOptions): StreamedBody;
  post<T = unknown>(
    url: string,
    body: unknown,
    options?: TaskOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  post<T = unknown>(
    url: string,
    body: unknown,
    options: TaskOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  post<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send("POST", url, { ...options, body });
  }

  /**
   * Sends a PUT.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   *   With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  put(url: string, body: unknown, options: StreamOptions): StreamedBody;
  put<T = unknown>(
    url: string,
    body: unknown,
    options?: TaskOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  put<T = unknown>(
    url: string,
    body: unknown,
    options: TaskOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  put<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send("PUT", url, { ...options, body });
  }

  /**
   * Sends a PATCH.
   *
   * @param url The URL; `params` are added to it.
   * @param body The body, sent as `RequestOptions.body` says.
   * @param options What the request sends, the check of the response body, and what the call gives.
   *   With `responseType: "stream"`, the chunks of the body as a stream.
   * @returns The body of the response, or the whole response with `observe: "response"`; a stream
   *   of the chunks of the body with `responseType: "stream"`.
   */
  patch(url: string, body: unknown, options: StreamOptions): StreamedBody;
  patch<T = unknown>(
    url: string,
    body: unknown,
    options?: TaskOptions<T> & { readonly observe?: "body" },
  ): Task<T, Failure>;
  patch<T = unknown>(
    url: string,
    body: unknown,
    options: TaskOptions<T> & { readonly observe: "response" },
  ): Task<HttpResponse<T>, Failure>;
  patch<T>(
    url: string,
    body: unknown,
    options: HttpClientOptions<T> = {},
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    return this.send("PATCH", url, { ...options, body });
  }

  /**
   * The shared step of every verb: builds the request, sends it, and checks the body. A streamed
   * request gives its chunks instead, and neither `parse` nor `observe` applies to it.
   *
   * @param method The verb.
   * @param url The URL.
   * @param options The options of `request`.
   * @returns The body, or the whole response when `observe` is `"response"`; a stream when the
   *   response type is `"stream"`.
   */
  private send<T>(
    method: string,
    url: string,
    options: HttpClientRequestOptions<T>,
  ): Task<T | HttpResponse<T>, Failure> | StreamedBody {
    const { parse, observe = "body", ...sent } = options;
    const request = new HttpRequest(method, url, sent);
    if (request.responseType === "stream") {
      return streamed(this.backend.handle(request));
    }
    const response = parsedResponse(this.backend.handle(request), request, parse);
    return observe === "response" ? response : map(response, (whole) => whole.body);
  }
}
