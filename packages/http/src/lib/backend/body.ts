// The body of a response, as the client, a resource or a mutation gives it: checked by the
// caller's `parse` when there is one, and taken as it is otherwise. A body `parse` refuses is an
// error that names the request, so a server that answers with an unexpected shape fails the call,
// instead of handing on a value that is not of its type.

import type { Task } from "@tinker/core";
import { createTask, flatMap, map, mapLeft, Right, type Either } from "@tinker/functional";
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
  return flatMap(sent, (response) =>
    createTask(map(
      mapLeft(parse(response.body), (cause) =>
        new Error(`The body of ${request.method} ${request.urlWithParams} is not valid: ${cause.message}`, {
          cause,
        })),
      (body) => ({ ...response, body }),
    )));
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
