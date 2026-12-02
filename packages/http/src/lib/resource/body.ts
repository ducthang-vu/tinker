// The body of a response, as a resource or a mutation gives it: checked by the caller's `parse`
// when there is one, and taken as it is otherwise. A body `parse` refuses is an error that names
// the request, so a server that answers with an unexpected shape fails the read or the call,
// instead of handing on a value that is not of its type.

import type { Task } from "@tinker/core";
import { createTask, flatMap, mapLeft, Right, type Either } from "@tinker/functional";
import type { HttpError } from "../backend/backend.ts";
import type { HttpRequest, HttpResponse } from "../backend/request.ts";

/**
 * Checks the body of a response: a Right holding the value, or a Left holding why it was refused.
 */
export type BodyParser<T> = (body: unknown) => Either<T, Error>;

/**
 * The body of the response to `request`, checked by `parse`.
 *
 * @param sent The response, or the failure of the request.
 * @param request The request, which the error names.
 * @param parse Checks the body. Without it the body is taken as it is: its type is not checked.
 * @returns The value `parse` gives; an Error, with the refusal as its cause, when it refuses.
 */
export function parsedBody<T>(
  sent: Task<HttpResponse, HttpError | Error>,
  request: HttpRequest,
  parse: BodyParser<T> = (body) => Right.of(body as T),
): Task<T, HttpError | Error> {
  return flatMap(sent, (response) =>
    createTask(mapLeft(parse(response.body), (cause) =>
      new Error(`The body of ${request.method} ${request.urlWithParams} is not valid: ${cause.message}`, {
        cause,
      }))));
}
