// The functor protocol, and the universal `map` and `flatMap`. A value maps itself by its MAP
// method, and chains itself by its CHAIN method. The library's boxes (Right, Left, Some, None,
// Stream, Task) implement both on their classes, and so does any value an app defines. A Stream
// maps and chains its items; a Task maps and chains its result. Arrays, native Maps and plain
// objects (records) are mapped natively: they are functors only, with no `ap` or `flatMap`,
// since neither has a lawful applicative or monad without extra structure.

import { Right, type Either } from "../monad/either.ts";
import type { Stream } from "../stream/stream.ts";
import type { Task } from "../stream/task.ts";
import type { Maybe } from "../monad/maybe.ts";
import { match, type Matchable } from "../monad/monad.ts";
import { AP, CHAIN, KIND, MAP } from "./symbols.ts";
import type { Kind, Kind1, KindOf } from "./kind.ts";

export { AP, CHAIN, KIND, MAP };

/** A functor: a value with a `map` of its own, under the MAP symbol. */
export interface Functor<T> {
  /** The value mapped with `f`: the map of a functor, under the MAP symbol. */
  [MAP]<U>(f: (value: T) => U): Functor<U>;
}

/**
 * An apply: a functor whose box can apply the function it holds to the value in another box, under
 * the AP symbol. The box holding the function is the receiver; its argument is the other box.
 */
export interface Apply<T> extends Functor<T> {
  /**
   * Applies the function this box holds to the value in `fa`: the ap of an apply, under the AP
   * symbol. The result is the box of the function's result.
   */
  [AP]<A, B>(this: Apply<(value: A) => B>, fa: Apply<A>): Apply<B>;
}

/**
 * An applicative: the operations of one box type, as a dictionary. It holds `of`, which puts a
 * value in a box, and `map` and `ap`, which must agree with the box's own protocol methods:
 * `map(box, f)` is the box's MAP, and `ap(ff, fa)` is its AP. A dictionary is built once per box
 * type and passed to generic code and to the laws, so a type needs no base class and no symbol
 * for `of`. The laws are in `applicativeLaws` in `@tinker/functional/testing`:
 *
 * - identity: `ap(of(id), v)` is `v`;
 * - homomorphism: `ap(of(f), of(x))` is `of(f(x))`;
 * - interchange: `ap(u, of(y))` is `ap(of(f => f(y)), u)`;
 * - composition: `ap(ap(ap(of(compose), u), v), w)` is `ap(u, ap(v, w))`;
 * - `map` is `ap` with `of`: `map(x, f)` is `ap(of(f), x)`.
 */
export interface Applicative<F extends Kind1> {
  /** Puts a value in a box of this family. */
  of<A>(value: A): Kind<F, A>;
  /** Maps the value in a box of this family: the box's MAP. */
  map<A, B>(box: Kind<F, A>, f: (value: A) => B): Kind<F, B>;
  /** Applies the function in `ff` to the value in `fa`: the box's AP. */
  ap<A, B>(ff: Kind<F, (value: A) => B>, fa: Kind<F, A>): Kind<F, B>;
}

/**
 * A monad: an applicative, with a `flatMap` in the dictionary too, which must agree with `ap`:
 * `ap(mf, mx)` is `flatMap(mf, f => map(mx, f))`, and `of` is its left identity. The monad laws are
 * checked by `monadLaws` in `@tinker/functional/testing`.
 */
export interface Monad<F extends Kind1> extends Applicative<F> {
  /** Chains a box of this family through `f`: the box's CHAIN. */
  flatMap<A, B>(box: Kind<F, A>, f: (value: A) => Kind<F, B>): Kind<F, B>;
}

/**
 * The box `B` mapped from values of type `T` to values of type `U`: the same kind of box, holding
 * `U`. The library's boxes are listed. A box that declares its witness under KIND maps to the box
 * the witness stands for, so a custom type keeps its own type. Another functor maps to a
 * `Functor<U>`, and any other matchable box to a `Matchable`.
 */
export type Mapped<B, T, U> = [B] extends [Either<T, infer E>] ? Either<U, E>
  : [B] extends [Maybe<T>] ? Maybe<U>
      : [B] extends [readonly T[]] ? U[]
          : [B] extends [Stream<T, infer R, infer E>] ? Stream<U, R, E | Error>
              : [B] extends [Task<T, infer E>] ? Task<U, E | Error>
                  : [B] extends [Map<infer K, T>] ? Map<K, U>
                      : [KindOf<B>] extends [never]
                          ? ([B] extends [Functor<T>] ? Functor<U>
                              : [B] extends [{ readonly [key: string]: T }] ? { [K in keyof B]: U }
                                  : Matchable)
                          : Kind<KindOf<B>, U>;

/**
 * The box of the same kind as `B`, holding `U`: the box's own type when it declares its witness
 * under KIND, and `Fallback` for a box that does not. `map`, `ap` and `flatMap` use it, so a custom
 * type keeps its type through them.
 */
export type SameKind<B, U, Fallback> = [KindOf<B>] extends [never] ? Fallback
  : Kind<KindOf<B>, U>;

/** The box a chain of `B` gives for values of type `U`: a Chain, unless B declares a KIND. */
export type Chained<B, U> = SameKind<B, U, Chain<U>>;

/**
 * A data-last `map`: one generic function, so `pipe` infers the result type from the box it is
 * given, with no annotations.
 */
export type MapFn<T, U> = <B extends MappableBox<T>>(self: B) => Mapped<B, T, U>;

/**
 * The boxes a data-last `map` accepts: the library's, and any functor (a value with a MAP method).
 * A matchable box without a MAP method is not a functor, so `map` does not accept it.
 */
type MappableBox<T>
  = | Either<T, unknown>
    | Maybe<T>
    | readonly T[]
    | Stream<T, unknown, unknown>
    | Task<T, unknown>
    | Map<unknown, T>
    | Readonly<Record<string, T>>
    | Functor<T>;

/** A chain: a value with a `flatMap` of its own, under the CHAIN symbol. */
export interface Chain<T> {
  /** The chain of `f`: the flatMap of a chain, under the CHAIN symbol. */
  [CHAIN]<U>(f: (value: T) => Chain<U>): Chain<U>;
}

/**
 * A data-last `flatMap` over a chain: one generic function, so the box it is given keeps its own
 * type, as the data-first form does (see Chained).
 */
export type ChainFn<T, U> = <B extends Chain<T>>(self: B) => Chained<B, U>;

/**
 * Apply the function a box holds to the value in another box: the ap of the box holding the
 * function. The Eithers and Maybes apply in order and stop at the first failure, a None or a Left,
 * so `ap` is the chain of `flatMap` and `map`. An array applies each function to each value, in
 * order. A Stream runs the function's stream, then the value's, and ends with the value's result.
 * A value that implements the AP protocol applies itself; a value without it cannot be applied.
 *
 * Data-first `ap(ff, fa)`, or data-last `ap(fa)`, which returns a function of the box holding the
 * function, the same way data-last `map` and `flatMap` take the box last.
 *
 * @param ff The box holding the function to apply.
 * @param fa The box holding the value to apply it to.
 * @returns The box of the function's result, for a box; for arrays, every result in order. For the
 * data-last form, a function of the box holding the function.
 * @throws {Error} When `ff` is not an array and has no AP method.
 * @example
 * ```ts
 * import { ap, Some } from "@tinker/functional";
 *
 * ap(Some.of((n: number) => n + 1), Some.of(2)); // Some(3)
 * ```
 */
export function ap<A, F>(
  fa: Either<A, F>,
): <B, E>(ff: Either<(value: A) => B, E>) => Either<B, E | F>;
export function ap<A>(fa: Maybe<A>): <B>(ff: Maybe<(value: A) => B>) => Maybe<B>;
export function ap<A>(fa: readonly A[]): <B>(ff: readonly ((value: A) => B)[]) => B[];
export function ap<A, F>(
  fa: Task<A, F>,
): <B, E>(ff: Task<(value: A) => B, E>) => Task<B, E | F | Error>;
export function ap<A, B, E, F>(
  ff: Task<(value: A) => B, E>,
  fa: Task<A, F>,
): Task<B, E | F | Error>;
export function ap<A, F>(
  fa: Stream<A, unknown, F>,
): <B, R, E>(ff: Stream<(value: A) => B, R, E>) => Stream<B, R, E | F | Error>;
export function ap<A>(fa: Apply<A>): <B>(ff: Apply<(value: A) => B>) => Apply<B>;
export function ap<A, B, E, F>(
  ff: Either<(value: A) => B, E>,
  fa: Either<A, F>,
): Either<B, E | F>;
export function ap<A, B>(ff: Maybe<(value: A) => B>, fa: Maybe<A>): Maybe<B>;
export function ap<A, B>(
  ff: readonly ((value: A) => B)[],
  fa: readonly A[],
): B[];
export function ap<A, B, R, E, F>(
  ff: Stream<(value: A) => B, R, E>,
  fa: Stream<A, unknown, F>,
): Stream<B, R, E | F | Error>;
export function ap<A, B, W extends Apply<unknown>>(
  ff: W & Apply<(value: A) => B>,
  fa: Apply<A>,
): SameKind<W, B, Apply<B>>;
export function ap<A, B>(ff: Apply<(value: A) => B>, fa: Apply<A>): Apply<B>;
export function ap(...args: readonly unknown[]): unknown {
  if (args.length === 1) {
    const [fa] = args;
    return (ff: unknown) => applyPair(ff, fa);
  }
  return applyPair(args[0], args[1]);
}

/**
 * Applies the function in `ff` to the value in `fa`, for the data-first and data-last `ap`.
 *
 * @param ff The box holding the function, or an array of functions.
 * @param fa The box holding the value, or an array of values.
 * @returns The box of the result, or the array of results.
 * @throws {Error} When `ff` is not an array and has no AP method.
 */
function applyPair(ff: unknown, fa: unknown): unknown {
  if (Array.isArray(ff)) {
    const values = fa as readonly unknown[];
    return ff.flatMap((f: (value: unknown) => unknown) => values.map((value) => f(value)));
  }
  if (hasMethod(ff, AP)) {
    return (ff as Apply<(value: unknown) => unknown>)[AP](fa as Apply<unknown>);
  }
  throw new Error(AP_NEEDS);
}

const AP_NEEDS = "ap needs an apply: a value with the AP method, or an array";

/**
 * A data-last `flatMap` returning an Either.
 *
 * @privateAPI Not in the public API: the signature of the data-last `flatMap` for Either, for the
 * library's own overloads. An app uses `flatMap` and lets the type be inferred.
 */
export type EitherFlatMapFn<T, U, F> = <E>(self: Either<T, E>) => Either<U, E | F>;

/** A data-last `flatMap` returning a Maybe. */
export type MaybeFlatMapFn<T, U> = (self: Maybe<T>) => Maybe<U>;

/**
 * Map the value of a box: `f` is applied to a value inside the box, and a box of the same case
 * holds the result. A case with no value is returned unchanged. A value that implements the MAP
 * protocol maps itself. An array maps each value; a native Map maps its values and keeps its keys
 * and their order; a plain object (its prototype is `Object.prototype` or `null`) maps its own
 * enumerable string keys and keeps its prototype. A class instance, or a Map subclass, is not a
 * record or a Map, so it cannot be mapped unless it implements the MAP protocol. A throw from `f`
 * propagates to the caller for an Either or a Maybe, which do not catch it; a Stream ends with a
 * failure instead. Data-first
 * `map(box, f)`, or data-last `map(f)`, which returns a function of the box.
 *
 * @param self The box to map: an Either, a Maybe, an array, a stream, a native Map, a plain object,
 * or another functor.
 * @param f The function applied to the value inside the box.
 * @returns A box of the same case holding the result, or, for the data-last form, a function of
 * the box.
 * @example
 * ```ts
 * import { map, Some } from "@tinker/functional";
 *
 * map(Some.of(2), (n: number) => n * 10); // Some(20)
 * ```
 *
 * @example
 * ```ts
 * import { map, Right } from "@tinker/functional";
 *
 * const addOne = map((n: number) => n + 1);
 * addOne(Right.of<number, string>(2)); // Right(3)
 * ```
 */
export function map<T, E, U>(self: Either<T, E>, f: (value: T) => U): Either<U, E>;
export function map<T, U>(self: Maybe<T>, f: (value: T) => U): Maybe<U>;
export function map<T, E, U>(self: Task<T, E>, f: (value: T) => U): Task<U, E | Error>;
export function map<T, R, E, U>(
  self: Stream<T, R, E>,
  f: (item: T) => U,
): Stream<U, R, E | Error>;
export function map<T, U>(f: (value: T) => U): MapFn<T, U>;
export function map<T, U, B extends Functor<T>>(
  self: B & Functor<T>,
  f: (value: T) => U,
): Mapped<B, T, U>;
export function map<T, U>(self: readonly T[], f: (value: T) => U): U[];
export function map<K, T, U>(self: Map<K, T>, f: (value: T) => U): Map<K, U>;
// A record is an object type with a string index signature, which a class instance lacks, so a
// class instance with the same fields is not accepted here.
export function map<S extends { readonly [key: string]: unknown }, U>(
  self: S,
  f: (value: S[keyof S]) => U,
): { [K in keyof S]: U };
export function map<T, U>(self: Matchable, f: (value: T) => U): Matchable;
export function map(...args: readonly unknown[]): unknown {
  if (args.length === 1) {
    const [f] = args as [(value: unknown) => unknown];
    return (self: Matchable) => map(self, f);
  }
  const [self, f] = args as [unknown, (value: unknown) => unknown];
  // A MAP method wins, so a custom type or a box of the library never reaches the native cases.
  if (hasMethod(self, MAP)) {
    return (self as Functor<unknown>)[MAP](f);
  }
  if (Array.isArray(self)) {
    return self.map((value) => f(value));
  }
  if (self instanceof Map && Object.getPrototypeOf(self) === Map.prototype) {
    return new Map([...self].map(([key, value]) => [key, f(value)]));
  }
  if (isPlainObject(self)) {
    return mapRecord(self, f);
  }
  throw new Error(MAP_NEEDS);
}

/**
 * Whether the value is a plain object: its prototype is `Object.prototype` or `null`. A class
 * instance is not plain, so it is not mapped as a record, even when it has the same keys.
 *
 * @param value The value to check.
 * @returns `true` for a plain object, `false` for anything else.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Maps the values of a plain object over its own enumerable string keys. The result keeps the
 * keys and the prototype (so a record with no prototype maps to one too), and each key is
 * defined as an own property, so a key such as `__proto__` stays a plain key.
 *
 * @param record The plain object to map.
 * @param f The function applied to each value.
 * @returns A new object with the same keys, holding the mapped values.
 */
function mapRecord(record: Record<string, unknown>, f: (value: unknown) => unknown): object {
  const result = Object.create(Object.getPrototypeOf(record) as object | null) as object;
  for (const key of Object.keys(record)) {
    Object.defineProperty(result, key, {
      value: f(record[key]),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return result;
}

const MAP_NEEDS = "map needs a functor: a value with the MAP method";
const FLAT_MAP_NEEDS = "flatMap needs a chain: a value with the CHAIN method";

/**
 * Whether the value is an object with a function under `key`.
 *
 * @param value The value to check.
 * @param key The symbol the method is stored under.
 * @returns `true` when `value` has a function under `key`.
 */
function hasMethod(value: unknown, key: symbol): boolean {
  return typeof value === "object" && value !== null && key in value
    && typeof (value as Record<symbol, unknown>)[key] === "function";
}

/**
 * Chain a box through `f`: `f` takes the value inside the box and returns a box, and that box is
 * the result. A case with no value is returned unchanged. Data-first `flatMap(box, f)`, or
 * data-last `flatMap(f)`, which returns a function of the box.
 *
 * @param self The box to chain through.
 * @param f The function that takes the value inside the box and returns the next box.
 * @returns The box `f` returned, or the box itself for a case with no value; for the data-last
 * form, a function of the box.
 * @example
 * ```ts
 * import { flatMap, None, Some } from "@tinker/functional";
 *
 * const positive = (n: number) => (n > 0 ? Some.of(n) : None.of<number>());
 * flatMap(Some.of(-1), positive); // None
 * ```
 */
export function flatMap<T, E, U, F>(
  self: Either<T, E>,
  f: (value: T) => Either<U, F>,
): Either<U, E | F>;
export function flatMap<T, U>(self: Maybe<T>, f: (value: T) => Maybe<U>): Maybe<U>;
export function flatMap<T, U, F>(
  f: (value: T) => Either<U, F>,
): <E>(self: Either<T, E>) => Either<U, E | F>;
export function flatMap<T, U>(f: (value: T) => Maybe<U>): MaybeFlatMapFn<T, U>;
export function flatMap<T, U, E, F>(
  self: Task<T, E>,
  f: (value: T) => Task<U, F>,
): Task<U, E | F | Error>;
export function flatMap<T, U, R, E, F>(
  self: Stream<T, R, E>,
  f: (item: T) => Stream<U, unknown, F>,
): Stream<U, R, E | F | Error>;

export function flatMap<T, U>(self: readonly T[], f: (value: T) => readonly U[]): U[];
export function flatMap<T, U, B extends Chain<T>>(
  self: B & Chain<T>,
  f: (value: T) => Chain<U>,
): Chained<B, U>;
export function flatMap<T, U, F>(
  f: (value: T) => Task<U, F>,
): <E>(self: Task<T, E>) => Task<U, E | F | Error>;
export function flatMap<T, U, F>(
  f: (item: T) => Stream<U, unknown, F>,
): <R, E>(self: Stream<T, R, E>) => Stream<U, R, E | F | Error>;

export function flatMap<T, U>(f: (value: T) => readonly U[]): (self: readonly T[]) => U[];
export function flatMap<T, U>(f: (value: T) => Chain<U>): ChainFn<T, U>;
export function flatMap<T, U>(
  self: Matchable,
  f: (value: T) => Matchable,
): Matchable;
export function flatMap(...args: readonly unknown[]): unknown {
  if (args.length === 1) {
    const [f] = args as [(value: unknown) => Matchable];
    return (self: Matchable) => flatMap(self, f);
  }
  const [self, f] = args as [unknown, (value: unknown) => unknown];
  if (Array.isArray(self)) {
    return self.flatMap((value) => (f as (value: unknown) => readonly unknown[])(value));
  }
  if (hasMethod(self, CHAIN)) {
    return (self as Chain<unknown>)[CHAIN](f as (value: unknown) => Chain<unknown>);
  }
  throw new Error(FLAT_MAP_NEEDS);
}

/**
 * The values of a list of Eithers, in order: a Right of all of them, or the first Left. The
 * Eithers are values already, so reading them runs no effect; after the first Left, nothing more
 * is read.
 *
 * @param eithers The Eithers to combine, in order.
 * @returns A Right of the values in order, or the first Left.
 */
export function sequence<T, E>(eithers: readonly Either<T, E>[]): Either<T[], E> {
  const values: T[] = [];
  // `flatMap` skips every step after the first Left, so only the Rights are collected.
  const checked = eithers.reduce<Either<void, E>>(
    (result, either) => flatMap(result, () => map(either, (value) => {
      values.push(value);
    })),
    Right.of<void, E>(undefined),
  );
  return map(checked, () => values);
}
