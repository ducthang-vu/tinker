/*
 * Compile-time checks for custom types that declare a KIND witness. A custom type keeps its own
 * type through map, ap and flatMap, data-first and data-last, and a type without a witness gets
 * the generic Functor, Apply or Chain. Each `@ts-expect-error` line must fail to compile: the
 * typecheck script fails when one of them compiles, since an unused directive is an error.
 */
import { describe, expect, test } from "vitest";
import { pipe } from "../function.ts";
import { AP, ap, CHAIN, type Chain, flatMap, MAP, map } from "./functor.ts";
import { type Kind1 } from "./kind.ts";
import { KIND } from "./symbols.ts";
import { type Maybe } from "../types/maybe.ts";

/** A custom box with a witness, and the three protocol methods. */
interface BoxK extends Kind1 {
  readonly type: Box<this["arg"]>;
}
class Box<T> {
  declare readonly [KIND]: BoxK;
  constructor(readonly value: T) {}

  [MAP]<U>(f: (value: T) => U): Box<U> {
    return new Box(f(this.value));
  }

  [AP]<A, B>(this: Box<(value: A) => B>, fa: Box<A>): Box<B> {
    return new Box(this.value(fa.value));
  }

  [CHAIN]<U>(f: (value: T) => Box<U>): Box<U> {
    return f(this.value);
  }
}

/** A custom chain with no witness: it keeps only the generic Chain type. */
class Untyped<T> {
  constructor(readonly value: T) {}

  [CHAIN]<U>(f: (value: T) => Untyped<U>): Untyped<U> {
    return f(this.value);
  }
}

// map keeps the Box, data-first and data-last.
const mapped: Box<string> = map(new Box(1), (n: number) => `${n}`);
const toText = map((n: number) => `${n}`);
const mappedLast: Box<string> = pipe(new Box(1), toText);
// @ts-expect-error a mapped Box holds the function's result, not the original value.
const mappedWrong: Box<number> = map(new Box(1), (n: number) => `${n}`);

// flatMap keeps the Box, data-first: the chain's result is the box of the function's result.
const chained: Box<string> = flatMap(new Box(1), (n: number) => new Box(`${n}`));
// @ts-expect-error a Box chain is a Box, not a Maybe.
const chainedNotMaybe: Maybe<string> = chained;

// flatMap keeps the Box, data-last, so pipe infers the Box through the chain.
const chainLast = flatMap((n: number) => new Box(`${n}`));
const chainedPiped: Box<string> = pipe(new Box(1), chainLast);
// @ts-expect-error the data-last chain still gives a Box, not a Maybe.
const chainedPipedNotMaybe: Maybe<string> = pipe(new Box(1), chainLast);

// ap keeps the Box of the function that holds the value's function.
const applied: Box<number> = ap(new Box((n: number) => n + 1), new Box(2));
// @ts-expect-error an ap on a Box is a Box of the function's result, not a Box of strings.
const appliedWrong: Box<string> = ap(new Box((n: number) => n + 1), new Box(2));

// ap, data-last: the box holding the function is the argument, so pipe keeps the Box.
const appliedLast = ap(new Box(2));
const appliedPiped: Box<number> = pipe(new Box((n: number) => n + 1), appliedLast);
// @ts-expect-error a data-last ap on a Box is a Box of the function's result, not of strings.
const appliedPipedWrong: Box<string> = pipe(new Box((n: number) => n + 1), appliedLast);

// A type without a witness gets the generic Chain, not a Box or a Maybe.
const untyped: Chain<number> = flatMap(new Untyped(1), (n: number) => new Untyped(n + 1));
// @ts-expect-error an untyped chain is a Chain, and is not a Box.
const untypedNotBox: Box<number> = untyped;

describe("custom types through map, ap and flatMap", () => {
  test("each operation keeps the custom type at run time", () => {
    expect(mapped.value)
      .toBe("1");
    expect(mappedLast.value)
      .toBe("1");
    expect(chained.value)
      .toBe("1");
    expect(chainedPiped.value)
      .toBe("1");
    expect(applied.value)
      .toBe(3);
    expect(untyped)
      .toEqual(new Untyped(2));
    // The compile-time checks above are the test; these values keep their lines in use at run time.
    expect([mappedWrong, chainedNotMaybe, chainedPipedNotMaybe, appliedWrong, untypedNotBox])
      .toHaveLength(5);
  });
});
