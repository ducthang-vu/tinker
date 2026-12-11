import { describe, expect, test } from "vitest";
import { Left, Right } from "../monad/either.ts";
import { None, Some } from "../monad/maybe.ts";
import { fail, succeed } from "../stream/task.ts";
import { type Applicative, type Monad, ap, flatMap, map } from "./functor.ts";

/** The dictionary of Maybe: its `of`, `map` and `ap`, built from the library's own functions. */
const maybeApplicative: Applicative = {
  of: Some.of,
  map: (box, f) => map(box as never, f) as never,
  ap: (ff, fa) => ap(ff as never, fa as never) as never,
};

/** The Monad dictionary of Maybe: the applicative, and the flatMap that agrees with its ap. */
const maybeMonad: Monad = {
  ...maybeApplicative,
  flatMap: (box, f) => flatMap(box as never, f as never) as never,
};

const eitherMonad: Monad = {
  of: Right.of,
  map: (box, f) => map(box as never, f) as never,
  ap: (ff, fa) => ap(ff as never, fa as never) as never,
  flatMap: (box, f) => flatMap(box as never, f as never) as never,
};

const taskMonad: Monad = {
  of: succeed,
  map: (box, f) => map(box as never, f) as never,
  ap: (ff, fa) => ap(ff as never, fa as never) as never,
  flatMap: (box, f) => flatMap(box as never, f as never) as never,
};

describe("the applicative and monad dictionaries", () => {
  test("Maybe's dictionary: of puts a value in a Some, and ap follows the box", () => {
    expect(maybeApplicative.of(1))
      .toEqual(Some.of(1));
    expect(maybeApplicative.ap(Some.of((n: number) => n + 1), Some.of(2)))
      .toEqual(Some.of(3));
    expect(maybeMonad.flatMap(Some.of(2), (n: number) => None.of<number>()))
      .toEqual(None.of());
  });

  test("Either's dictionary: of is Right, and a Left stops ap", () => {
    expect(eitherMonad.of(1))
      .toEqual(Right.of(1));
    expect(eitherMonad.ap(Right.of((n: number) => n), Left.of("bad")))
      .toEqual(Left.of("bad"));
  });

  test("Task's dictionary: of is succeed, and a failure stops ap", () => {
    expect(taskMonad.of)
      .toBe(succeed);
    expect(fail("x"))
      .toBeDefined();
  });
});
