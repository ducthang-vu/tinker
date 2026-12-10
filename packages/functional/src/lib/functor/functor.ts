// The functor protocol, and the universal `map` and `flatMap`. A value that implements the MAP
// protocol maps itself. A matchable box with no MAP method is mapped by its case's registered
// implementation (see registry.ts). The built-in cases are registered at the bottom of this file:
// Right and Left for Either, Some and None for Maybe.

import { Left, Right, type Either, valueOrThrow } from "../monad/either.ts";
import type { Stream } from "../stream/stream.ts";
import { Some, type Maybe } from "../monad/maybe.ts";
import { MATCHABLE, match, type Matchable } from "../monad/monad.ts";
import {
  flatMapFor,
  implementFlatMap,
  implementMap,
  mapFor,
  type FlatMapImpl,
  type MapImpl,
} from "./registry.ts";

/** The functor protocol: a value that maps itself. Any value may implement it, matchable or not. */
export const MAP: unique symbol = Symbol("map");

/** A functor: a value with a `map` of its own, under the MAP symbol. */
export interface Functor<T> {
  /** The value mapped with `f`: the map of a functor, under the MAP symbol. */
  [MAP]<U>(f: (value: T) => U): Functor<U>;
}

/**
 * The box `B` mapped from values of type `T` to values of type `U`: the same kind of box, holding
 * `U`. The library's boxes are listed. Another functor maps to a `Functor<U>`, and any other
 * matchable box to a `Matchable`.
 */
export type Mapped<B, T, U> = [B] extends [Either<T, infer E>] ? Either<U, E>
  : [B] extends [Maybe<T>] ? Maybe<U>
      : [B] extends [readonly T[]] ? U[]
          : [B] extends [Stream<infer X, T, infer E>] ? Stream<X, U, E | Error>
              : [B] extends [Functor<T>] ? Functor<U>
                  : Matchable;

/**
 * A data-last `map`: one generic function, so `pipe` infers the result type from the box it is
 * given, with no annotations.
 */
export type MapFn<T, U> = <B extends MappableBox<T>>(self: B) => Mapped<B, T, U>;

/**
 * The boxes a data-last `map` accepts: the library's, and any functor (a value with a MAP method).
 * A matchable box with only a registered case is mapped data-first, so its type is checked.
 */
type MappableBox<T>
  = | Either<T, unknown>
    | Maybe<T>
    | readonly T[]
    | Stream<unknown, T, unknown>
    | Functor<T>;

/** The chain protocol: a value that chains itself. Any value may implement it, matchable or not. */
export const CHAIN: unique symbol = Symbol("chain");

/** A chain: a value with a `flatMap` of its own, under the CHAIN symbol. */
export interface Chain<T> {
  /** The chain of `f`: the flatMap of a chain, under the CHAIN symbol. */
  [CHAIN]<U>(f: (value: T) => Chain<U>): Chain<U>;
}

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
 * protocol maps itself; a matchable box without it uses its case's registered `map`. Data-first
 * `map(box, f)`, or data-last `map(f)`, which returns a function of the box.
 *
 * @param self The box to map: an Either, a Maybe, an array, a stream, or another functor.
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
export function map<T, X, E, U>(
  self: Stream<X, T, E>,
  f: (result: T) => U,
): Stream<X, U, E | Error>;
export function map<T, U>(self: Maybe<T>, f: (value: T) => U): Maybe<U>;
export function map<T, U>(f: (value: T) => U): MapFn<T, U>;
export function map<T, U>(self: readonly T[], f: (value: T) => U): U[];
export function map<T, U>(self: Functor<T>, f: (value: T) => U): Functor<U>;
export function map<T, U>(self: Matchable, f: (value: T) => U): Matchable;
export function map(...args: readonly unknown[]): unknown {
  if (args.length === 1) {
    const [f] = args as [(value: unknown) => unknown];
    return (self: Matchable) => map(self, f);
  }
  const [self, f] = args as [unknown, (value: unknown) => unknown];
  if (Array.isArray(self)) {
    return self.map((value) => f(value));
  }
  if (hasMethod(self, MAP)) {
    return (self as Functor<unknown>)[MAP](f);
  }
  return mapFor(caseNameOf(self, MAP_NEEDS))(self as Matchable, f);
}

const MAP_NEEDS = "map needs a functor (a value with the MAP method) or a matchable box";
const FLAT_MAP_NEEDS = "flatMap needs a chain (a value with the CHAIN method) or a matchable box";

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
 * The case name of a matchable box. Throws `message` for a value that is not matchable.
 *
 * @param value The value to read the case name from.
 * @param message The error message, for a value that is not matchable.
 * @returns The case name of the box.
 * @throws {Error} With `message`, when `value` is not matchable.
 */
function caseNameOf(value: unknown, message: string): string {
  if (typeof value === "object" && value !== null && MATCHABLE in value) {
    return (value as Matchable)[MATCHABLE].name;
  }
  throw new Error(message);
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
export function flatMap<T, X, E, Y, R2, F>(
  self: Stream<X, T, E>,
  f: (result: T) => Stream<Y, R2, F>,
): Stream<X | Y, R2, E | F | Error>;
export function flatMap<T, U>(self: readonly T[], f: (value: T) => readonly U[]): U[];
export function flatMap<T, U>(self: Chain<T>, f: (value: T) => Chain<U>): Chain<U>;
export function flatMap<T, Y, R2, F>(
  f: (result: T) => Stream<Y, R2, F>,
): <X, E>(self: Stream<X, T, E>) => Stream<X | Y, R2, E | F | Error>;
export function flatMap<T, U>(f: (value: T) => readonly U[]): (self: readonly T[]) => U[];
export function flatMap<T, U>(f: (value: T) => Chain<U>): (self: Chain<T>) => Chain<U>;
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
  return flatMapFor(caseNameOf(self, FLAT_MAP_NEEDS))(
    self as Matchable,
    f as (value: unknown) => Matchable,
  );
}

/**
 * Maps an Either: `f` is applied to a Right's value; a Left is returned unchanged.
 *
 * @param box The Either to map.
 * @param f The function applied to a Right's value.
 * @returns A Right of `f`'s result, or the Left unchanged.
 */
const eitherMap: MapImpl = (box, f) =>
  match<unknown, unknown, Either<unknown, unknown>>(box as Either<unknown, unknown>, {
    Right: (value) => Right.of(f(value)),
    Left: () => box as Either<unknown, unknown>,
  });

/**
 * Chains an Either: `f` is applied to a Right's value; a Left is returned unchanged.
 *
 * @param box The Either to chain through.
 * @param f The function that takes a Right's value and returns the next Either.
 * @returns The Either `f` returned, or the Left unchanged.
 */
const eitherFlatMap: FlatMapImpl = (box, f) =>
  match<unknown, unknown, Either<unknown, unknown>>(box as Either<unknown, unknown>, {
    Right: (value) => f(value) as Either<unknown, unknown>,
    Left: () => box as Either<unknown, unknown>,
  });

/**
 * Maps a Maybe: `f` is applied to a Some's value; a None is returned unchanged.
 *
 * @param box The Maybe to map.
 * @param f The function applied to a Some's value.
 * @returns A Some of `f`'s result, or the None unchanged.
 */
const maybeMap: MapImpl = (box, f) =>
  match<unknown, Maybe<unknown>>(box as Maybe<unknown>, {
    Some: (value) => Some.of(f(value)),
    None: () => box as Maybe<unknown>,
  });

/**
 * Chains a Maybe: `f` is applied to a Some's value; a None is returned unchanged.
 *
 * @param box The Maybe to chain through.
 * @param f The function that takes a Some's value and returns the next Maybe.
 * @returns The Maybe `f` returned, or the None unchanged.
 */
const maybeFlatMap: FlatMapImpl = (box, f) =>
  match<unknown, Maybe<unknown>>(box as Maybe<unknown>, {
    Some: (value) => f(value) as Maybe<unknown>,
    None: () => box as Maybe<unknown>,
  });

// The built-in cases. A case name can be registered once, so these must stay the only ones.
implementMap("Right", eitherMap);
implementMap("Left", eitherMap);
implementFlatMap("Right", eitherFlatMap);
implementFlatMap("Left", eitherFlatMap);
implementMap("Some", maybeMap);
implementMap("None", maybeMap);
implementFlatMap("Some", maybeFlatMap);
implementFlatMap("None", maybeFlatMap);

/**
 * The values of a list of Eithers, in order: a Right of all of them, or the first Left. Every
 * step is run, so use it for steps that have no effects.
 *
 * @param eithers The Eithers to combine, in order.
 * @returns A Right of the values in order, or the first Left.
 */
export function sequence<T, E>(eithers: readonly Either<T, E>[]): Either<T[], E> {
  const firstLeft = eithers.find((either) => isLeft(either));
  return firstLeft ?? Right.of(eithers.map((either) => valueOrThrow(either)));
}

/**
 * Whether an Either is a Left. Read by `match`, so it holds for any copy of the Either type.
 *
 * @param either The Either to test.
 * @returns True for a Left, false for a Right.
 */
function isLeft<T, E>(either: Either<T, E>): either is Left<E> {
  return match<T, E, boolean>(either, {
    Right: () => false,
    Left: () => true,
  });
}
