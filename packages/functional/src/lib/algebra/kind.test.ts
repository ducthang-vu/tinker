import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../types/either.ts";
import { Some, None, type Maybe } from "../types/maybe.ts";
import { Stream } from "../types/stream/stream.ts";
import { succeed, type Task } from "../types/stream/task.ts";
import { pipe } from "../function.ts";
import { type Applicative, type Monad, ap, flatMap, map } from "./functor.ts";
import { type EitherK, type Kind, type KindOf, type Kind1, type MaybeK } from "./kind.ts";
import { KIND, MAP } from "./symbols.ts";

/*
 * Compile-time checks. Each `@ts-expect-error` line must fail to compile: the typecheck script
 * fails when one of them compiles, since an unused expect-error is an error.
 */

// Witnesses of the built-in boxes, read back from the boxes' declarations.
type _MaybeWitness = KindOf<Some<number>> extends MaybeK ? true : never;
type _NoneWitness = KindOf<None> extends MaybeK ? true : never;
type _EitherWitness = KindOf<Right<number>> extends EitherK<never> ? true : never;
const witnesses: [_MaybeWitness, _NoneWitness, _EitherWitness] = [true, true, true];

// The witness of an Either carries its error type, from either case, and the dictionaries keep it.
type _SameWitness<X, Y> = [X] extends [Y] ? ([Y] extends [X] ? true : never) : never;
const eitherWitness: _SameWitness<KindOf<Either<number, string>>, EitherK<string>> = true;
const leftWitness: _SameWitness<KindOf<Left<string>>, EitherK<string>> = true;
const eitherBox: Kind<EitherK<string>, number> = Right.of<number, string>(1);
// @ts-expect-error a Left of a number is not a Left of a string, so it is not an Either of strings.
const wrongLeft: Kind<KindOf<Either<number, string>>, number> = Left.of<number, number>(1);

// A Maybe is a Maybe<A>, and nothing else.
const maybeBox: Kind<MaybeK, number> = Some.of(1);
const noneBox: Kind<MaybeK, number> = None.of<number>();
// @ts-expect-error A Maybe is not an Either.
const notEither: Kind<EitherK<string>, number> = Some.of(1);

// Operations keep the concrete type of their box.
const mapped = map(Some.of(1), (n: number) => `${n}`);
const mappedIsMaybe: Maybe<string> = mapped;
// @ts-expect-error map on a Maybe returns a Maybe, not an Either.
const mappedIsNotEither: Either<string, string> = mapped;

const chained = flatMap(Some.of(1), (n: number) => Some.of(n + 1));
const chainedIsMaybe: Maybe<number> = chained;
// @ts-expect-error a Maybe chain does not produce an Either.
const chainedIsNotEither: Either<number, string> = chained;

const applied = ap(Some.of((n: number) => n + 1), Some.of(1));
const appliedIsMaybe: Maybe<number> = applied;

// pipe keeps its inference: each step is typed from the step before.
const piped = pipe(Some.of(1), (m) => map(m, (n: number) => n * 2));
const pipedIsMaybe: Maybe<number> = piped;

// A Task is a Stream with no items, and a task's map is still a task, not a stream of items.
const task: Task<number, string> = succeed(1);
const taskMapped: Task<string, string | Error> = map(task, (n: number) => `${n}`);
// @ts-expect-error a task's map has the result type of its function, not the one asked for.
const taskWrong: Task<number, string> = map(task, (n: number) => `${n}`);

// A custom type declares its own witness, and gets a dictionary, with no base class.
interface BoxK extends Kind1 {
  readonly type: Box<this["arg"]>;
}
class Box<T> {
  declare readonly [KIND]: BoxK;
  constructor(readonly value: T) {}
}
const boxApplicative: Applicative<BoxK> = {
  of: (value) => new Box(value),
  map: (box, f) => new Box(f(box.value)),
  ap: (ff, fa) => new Box(ff.value(fa.value)),
};
const boxMonad: Monad<BoxK> = {
  ...boxApplicative,
  flatMap: (box, f) => f(box.value),
};
const boxValue: Box<number> = boxMonad.of(1);
// @ts-expect-error a Box is not a Maybe.
const boxIsNotMaybe: Maybe<number> = boxValue;

// A custom functor with a witness keeps its own type under map, not the Functor fallback.
interface IdK extends Kind1 {
  readonly type: Id<this["arg"]>;
}
class Id<T> {
  declare readonly [KIND]: IdK;
  constructor(readonly value: T) {}
  [MAP]<U>(f: (value: T) => U): Id<U> {
    return new Id(f(this.value));
  }
}
const idMapped: Id<string> = map(new Id(1), (n: number) => `${n}`);
// @ts-expect-error a mapped Id is an Id of the function's result, not of the original value.
const idWrong: Id<number> = map(new Id(1), (n: number) => `${n}`);

describe("the kind witnesses", () => {
  test("the witnesses compile, and the boxes are ordinary values at run time", () => {
    expect(witnesses)
      .toEqual([true, true, true]);
    expect(maybeBox)
      .toEqual(Some.of(1));
    expect(noneBox)
      .toEqual(None.of());
    expect(mappedIsMaybe)
      .toEqual(Some.of("1"));
    expect(chainedIsMaybe)
      .toEqual(Some.of(2));
    expect(appliedIsMaybe)
      .toEqual(Some.of(2));
    expect(pipedIsMaybe)
      .toEqual(Some.of(2));
    expect(boxMonad.flatMap(boxValue, (n) => new Box(n + 1)).value)
      .toBe(2);
    expect(taskMapped)
      .toBeDefined();
    expect(Stream.end(1))
      .toBeInstanceOf(Stream);
  });
});
