// scan: accumulates a stream. Each value of the source, with the accumulated value so far, gives
// the next accumulated value, and the result emits it. An error and the end of the source pass
// through unchanged. Nothing is emitted until the source emits, so the initial value is no item.
// If `step` throws, the stream ends with that Error, and the source is cancelled.

import { attempt, Left, Right } from "../either.ts";
import { match } from "../../core/match.ts";
import { type Cancel, isClosed, Stream, subscribe } from "./stream.ts";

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
  return Stream.from<A, R, E | Error>((sink) => {
    let accumulated = initial;
    let failed = false;
    let cancelSource: Cancel | undefined;
    const fail = (error: Error): void => {
      failed = true;
      sink.end(Left.of<E | Error, R>(error));
      cancelSource?.();
    };
    cancelSource = subscribe(source, {
      next: (item, cancelUpstream) => {
        match<T, E, void>(item, {
          Right: (value) => {
            match<A, Error, void>(attempt(step)(accumulated, value), {
              Right: (next) => {
                accumulated = next;
                sink.next(Right.of<A, E | Error>(accumulated));
              },
              Left: fail,
            });
          },
          Left: (error) => {
            sink.next(Left.of<E | Error, A>(error));
          },
        });
        // A cancel made downstream, while the value was passed on, stops a synchronous source too.
        if (isClosed(sink)) {
          cancelUpstream();
        }
      },
      end: (result) => {
        sink.end(result);
      },
    });
    if (failed) {
      cancelSource();
    }
    return cancelSource;
  });
}
