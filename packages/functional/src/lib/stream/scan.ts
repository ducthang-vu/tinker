// scan: accumulates a stream. Each value of the source, with the accumulated value so far, gives
// the next accumulated value, and the result emits it. An error and the end of the source pass
// through unchanged. Nothing is emitted until the source emits, so the initial value is no item.

import { type Either, Left, Right } from "../monad/either.ts";
import { match } from "../monad/monad.ts";
import { run, Stream, subscribe } from "./stream.ts";

/**
 * The accumulated stream of `source`: each value gives the next accumulated value, emitted here.
 *
 * @example
 * ```ts
 * // Emits 1, 3, 6 for the values 1, 2, 3.
 * const sums = scan(numbers, (sum, value) => sum + value, 0);
 * ```
 *
 * @param source The stream to accumulate.
 * @param step Gives the next accumulated value, from the accumulated value so far and a value.
 * @param initial The accumulated value before the first value.
 * @returns The stream of accumulated values.
 */
export function scan<T, A, R, E>(
  source: Stream<T, R, E>,
  step: (accumulated: A, value: T) => A,
  initial: A,
): Stream<A, R, E | Error> {
  return Stream.from<A, R, E>((sink) => {
    let accumulated = initial;
    return subscribe(source, {
      next: (item) => {
        match<T, E, void>(item, {
          Right: (value) => {
            accumulated = step(accumulated, value);
            sink.next(Right.of<A, E>(accumulated));
          },
          Left: (error) => {
            sink.next(Left.of<E, A>(error));
          },
        });
      },
      end: (result) => {
        sink.end(result);
      },
    });
  });
}
