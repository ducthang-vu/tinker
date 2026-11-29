// filter: keeps the values of a stream that a predicate accepts. The values it rejects are dropped.
// An error and the end of the source pass through unchanged.

import { type Either, Left, Right } from "../monad/either.ts";
import { match } from "../monad/monad.ts";
import { Stream, subscribe } from "./stream.ts";

/**
 * The values of `source` that `keep` accepts. A type guard narrows the values of the result.
 *
 * @example
 * ```ts
 * // Keeps only the even numbers.
 * const evens = filter(numbers, (value) => value % 2 === 0);
 * ```
 *
 * @param source The stream to filter.
 * @param keep Whether a value is kept.
 * @returns The stream of the kept values.
 */
export function filter<T, U extends T, R, E>(
  source: Stream<T, R, E>,
  keep: (value: T) => value is U,
): Stream<U, R, E | Error>;
export function filter<T, R, E>(
  source: Stream<T, R, E>,
  keep: (value: T) => boolean,
): Stream<T, R, E | Error>;
export function filter<T, R, E>(
  source: Stream<T, R, E>,
  keep: (value: T) => boolean,
): Stream<T, R, E | Error> {
  return Stream.from<T, R, E>((sink) => subscribe(source, {
    next: (item) => {
      match<T, E, void>(item, {
        Right: (value) => {
          if (keep(value)) {
            sink.next(Right.of<T, E>(value));
          }
        },
        Left: (error) => {
          sink.next(Left.of<E, T>(error));
        },
      });
    },
    end: (result) => {
      sink.end(result);
    },
  }));
}
