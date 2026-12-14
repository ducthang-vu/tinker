// The body of a response, as the client, a resource or a mutation gives it: checked by the
// caller's `parse` when there is one, and taken as it is otherwise. A body `parse` refuses is an
// error that names the request, so a server that answers with an unexpected shape fails the call,
// instead of handing on a value that is not of its type.

import type { Task } from "@tinker/core";
import { fail, flatMap, map, match, Left, Right, run, Stream, subscribe, succeed, toError, type Either } from "@tinker/functional";
import type { HttpError } from "./backend.ts";
import type { HttpRequest, HttpResponse } from "./request.ts";

/**
 * Checks the body of a response: a Right holding the value, or a Left holding why it was refused.
 */
export type BodyParser<T> = (body: unknown) => Either<T, Error>;

/**
 * The response to `request`, with its body checked by `parse`.
 *
 * @param sent The response, or the failure of the request.
 * @param request The request, which the error names.
 * @param parse Checks the body. Without it the body is taken as it is: its type is not checked.
 * @returns The response, holding the value `parse` gives; an Error, with the refusal as its cause,
 *   when it refuses.
 */
export function parsedResponse<T>(
  sent: Task<HttpResponse, HttpError | Error>,
  request: HttpRequest,
  parse: BodyParser<T> = (body) => Right.of(body as T),
): Task<HttpResponse<T>, HttpError | Error> {
  return flatMap(sent, (response): Task<HttpResponse<T>, Error> =>
    match<T, Error, Task<HttpResponse<T>, Error>>(parse(response.body), {
      Left: (cause) => fail(new Error(`The body of ${request.method} ${request.urlWithParams} is not valid: ${cause.message}`, {
        cause,
      })),
      Right: (body) => succeed({ ...response, body }),
    }));
}

/**
 * The body of the response to `request`, checked by `parse`, as `parsedResponse` says.
 *
 * @param sent The response, or the failure of the request.
 * @param request The request, which the error names.
 * @param parse Checks the body.
 * @returns The value `parse` gives, or the Error of its refusal.
 */
export function parsedBody<T>(
  sent: Task<HttpResponse, HttpError | Error>,
  request: HttpRequest,
  parse?: BodyParser<T>,
): Task<T, HttpError | Error> {
  return map(parsedResponse(sent, request, parse), (response) => response.body);
}

/** What a streamed response fails with: an HttpError for a status that is not 2xx, or an Error. */
type Failure = HttpError | Error;

/** The response of a streamed call, without its body: the body's chunks are its items. */
export type StreamedHead = Omit<HttpResponse, "body">;

/** The result of a streamed call: the body's chunks, then the response's status and headers. */
export type StreamedBody = Stream<Uint8Array, StreamedHead, Failure>;

/**
 * The stream of a streamed call's outcome: its chunks as they arrive, then the response's head. The
 * outcome's own failure (a status that is not 2xx, a network failure) ends the stream with it, and
 * cancelling the stream cancels both the outcome and the body.
 *
 * @param outcome The call's outcome, which gives the response with its body unread.
 * @returns A stream of the body's chunks, which ends with the response's status and headers.
 */
export function streamedBody(outcome: Task<HttpResponse, Failure>): StreamedBody {
  return Stream.from<Uint8Array, StreamedHead, Failure>((sink) => {
    let cancelled = false;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const cancelOutcome = run(outcome, {
      next: ({ body, ...head }) => {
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
        sink.end(Left.of(toError(error)));
      }
    };
    return () => {
      cancelled = true;
      cancelOutcome();
      // A body that already failed rejects its cancel. Its failure was delivered as the end.
      void reader
        ?.cancel()
        .catch(() => undefined);
    };
  });
}
