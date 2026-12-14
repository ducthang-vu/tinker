import { describe, expect, test } from "vitest";
import { Right, type Either } from "../types/either.ts";
import { Some } from "../types/maybe.ts";
import { Stream } from "../types/stream/stream.ts";
import { type Applicative, type Monad, ap, flatMap, map } from "./functor.ts";
import { type Kind, type MaybeK, type StreamK } from "./kind.ts";

/*
 * Compile-time checks for Stream. Each `@ts-expect-error` line must fail to compile: the typecheck
 * script fails when one of them compiles, since an unused directive is an error. A family's error
 * type is the E its witness names, plus Error, since a map or chain can fail with one.
 */

/** The monad of Streams with items X and error type E, from the library's own functions. */
const streamMonad = <X, E>(): Monad<StreamK<X, E | Error>> => ({
  of: (value) => Stream.end(value),
  map: (stream, f) => map(stream, f),
  ap: (ff, fa) => ap(ff, fa),
  flatMap: (stream, f) => flatMap(stream, f),
});

// Valid: the family's types hold through of, map and flatMap.
const numbers = streamMonad<never, string>();
const doubled: Kind<StreamK<never, string | Error>, number> = numbers.of(2);
const mappedNumbers: Kind<StreamK<never, string | Error>, string> = numbers.map(doubled, (n) => `${n}`);
const chained: Kind<StreamK<never, string | Error>, string> = numbers.flatMap(doubled, (n) =>
  numbers.of(`${n * 2}`));

// Items are fixed by the family: a stream of other items does not substitute silently.
// @ts-expect-error a stream of strings is not a stream of numbers.
const wrongItems: Kind<StreamK<number, string>, number> = Stream.fromIterable(["a"]);

// The result type is the one the function returns: a number into a string family is rejected.
// @ts-expect-error a map to a number does not make a string.
const wrongResult: Kind<StreamK<never, string | Error>, string> = numbers.map(doubled, (n) => n);

// A Maybe dictionary cannot consume an Either, and its flatMap cannot return an Either.
const maybeMap: Applicative<MaybeK>["map"] = (box, f) => map(box, f);
const maybeMonad: Monad<MaybeK> = {
  of: (value) => Some.of(value),
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff, fa),
  flatMap: (box, f) => flatMap(box, f),
};
const either: Either<number, string> = Right.of(1);
// @ts-expect-error a Maybe dictionary does not take an Either.
const mixed = maybeMap(either, (n: number) => n);
// @ts-expect-error a Maybe chain does not return a Right.
const chainedToEither = maybeMonad.flatMap(maybeMonad.of(1), () => Right.of<number, string>(1));

describe("the stream types", () => {
  test("the valid combinations run, and the invalid ones are rejected at compile time", () => {
    expect(doubled)
      .toBeInstanceOf(Stream);
    expect(mappedNumbers)
      .toBeInstanceOf(Stream);
    expect(chained)
      .toBeInstanceOf(Stream);
    expect(wrongItems)
      .toBeDefined();
    expect(wrongResult)
      .toBeDefined();
    expect(mixed)
      .toBeDefined();
    expect(chainedToEither)
      .toBeDefined();
  });
});
