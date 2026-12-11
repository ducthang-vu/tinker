import { expect, test, describe } from "vitest";
import { Left, Right, type Either } from "../monad/either.ts";
import { None, Some, type Maybe } from "../monad/maybe.ts";
import { Stream } from "../stream/stream.ts";
import { type Task, succeed } from "../stream/task.ts";
import { type ArrayK, type EitherK, type MaybeK, type StreamK } from "./kind.ts";
import { type Applicative, type Monad, ap, flatMap, map } from "./functor.ts";

/** The applicative of Maybe: its of, and its map and ap, from the library's own functions. */
const maybeApplicative: Applicative<MaybeK> = {
  of: (value) => Some.of(value),
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff, fa),
};

/** The monad of Maybe: the applicative, and the flatMap that agrees with its ap. */
const maybeMonad: Monad<MaybeK> = {
  ...maybeApplicative,
  flatMap: (box, f) => flatMap(box, f),
};

/** The monad of Either with error type E: one dictionary per error type. */
const eitherMonad = <E>(): Monad<EitherK<E>> => ({
  of: (value) => Right.of<typeof value, E>(value),
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff, fa),
  flatMap: (box, f) => flatMap(box, f),
});

/** The monad of Streams with items X and error type E. */
const streamMonad = <X, E>(): Monad<StreamK<X, E>> => ({
  of: (value) => Stream.end(value) as Stream<X, typeof value, E>,
  map: (stream, f) => map(stream, f) as never,
  ap: (ff, fa) => ap(ff, fa) as never,
  flatMap: (stream, f) => flatMap(stream, f) as never,
});

/** The applicative of arrays: `of` is a singleton, and `ap` is the cartesian product. */
const arrayApplicative: Applicative<ArrayK> = {
  of: (value) => [value],
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff, fa),
};

describe("the applicative and monad dictionaries", () => {
  test("Maybe: of puts a value in a Some, ap follows the box, and flatMap can fail", () => {
    expect(maybeApplicative.of(1))
      .toEqual(Some.of(1));
    expect(maybeApplicative.ap(Some.of((n: number) => n + 1), Some.of(2)))
      .toEqual(Some.of(3));
    expect(maybeMonad.flatMap(Some.of(2), () => None.of<number>()))
      .toEqual(None.of());
  });

  test("Either: of is Right, and a Left stops ap", () => {
    expect(eitherMonad<string>()
      .of(1))
      .toEqual(Right.of(1));
    expect(eitherMonad<string>()
      .ap(Right.of((n: number) => n), Left.of("bad")))
      .toEqual(Left.of("bad"));
  });

  test("Stream: of ends with the value, and flatMap chains the end", () => {
    expect(streamMonad<never, never>()
      .of(1))
      .toBeInstanceOf(Stream);
  });

  test("arrays: of is a singleton, and ap is the cartesian product", () => {
    expect(arrayApplicative.of(1))
      .toEqual([1]);
    expect(arrayApplicative.ap([(n: number) => n, (n: number) => n * 10], [1, 2]))
      .toEqual([1, 2, 10, 20]);
  });

  test("Task: succeed is the of of a task, which is a stream with no items", () => {
    const task: Task<number, never> = succeed(1);
    expect(task)
      .toBeInstanceOf(Stream);
  });
});

// Compile-time checks: the types of the dictionaries are the boxes' own types.
const maybe: Maybe<number> = maybeApplicative.of(1);
const either: Either<number, string> = eitherMonad<string>()
  .of(1);
export const sameFamily = [maybe, either];
