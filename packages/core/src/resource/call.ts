// How a resource and a mutation call the function the app gave them (a loader or a mutator): a
// call that throws is a failure, given as an Error, so the caller handles it like any other
// failure, and at the same time as the call. The call is made once, and the caller reads its
// outcome with `use` or `match`, so the sync and async timing of each call stays what it was.

import { Left, Right, type Either } from "@tinker/functional";

/**
 * Calls `call`, and gives what it returns as a Right. When it throws, the failure is given as a
 * Left: an Error is kept, and anything else is wrapped in one.
 *
 * @param call The function to call, with what it needs already bound.
 * @returns The value `call` returns, or the error it threw.
 * @example Parsing text that is not JSON gives a Left.
 * ```ts
 * const parsed = callOrFail(() => JSON.parse(text));
 * ```
 */
export function callOrFail<A>(call: () => A): Either<A, Error> {
  try {
    return Right.of(call());
  } catch (thrown) {
    return Left.of(asError(thrown));
  }
}

/**
 * A failure as an Error: an Error is kept, anything else is wrapped.
 *
 * @param value The failure, as it was thrown or rejected.
 * @returns The failure as an Error.
 * @example A string failure is wrapped in an Error with that message.
 * ```ts
 * asError("offline").message; // "offline"
 * ```
 */
export function asError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}
