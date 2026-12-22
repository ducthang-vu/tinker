// filter: keeps the values of a stream that a predicate accepts. The values it rejects are dropped.
// An error and the end of the source pass through unchanged. If the predicate throws, the stream
// ends with that Error, and the source is cancelled.

import { attempt, Left, Right } from "../either.ts";
import { match } from "../../core/match.ts";
import { type Cancel, isClosed, Stream, subscribe } from "./stream.ts";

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
  return Stream.from<T, R, E | Error>((sink) => {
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
            match<boolean, Error, void>(attempt(keep)(value), {
              Right: (kept) => {
                if (kept) {
                  sink.next(Right.of<T, E | Error>(value));
                }
              },
              Left: fail,
            });
          },
          Left: (error) => {
            sink.next(Left.of<E | Error, T>(error));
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
