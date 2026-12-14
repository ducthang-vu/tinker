// Semigroups and monoids, as dictionaries of values: a value type has a `concat` that joins two
// values, and a monoid also has an `empty` that joins to nothing. They need no box or monad: a
// total, an error list or a setting merges with `concat`, and `fold` joins a list of them. The
// laws are checked by `semigroupLaws` and `monoidLaws` in `@tinker/functional/testing`.

import { None, type Maybe, orElse } from "../types/maybe.ts";

/**
 * A semigroup: a type with an associative `concat`. The laws, checked by `semigroupLaws`:
 *
 * - associativity: `concat(concat(x, y), z)` is `concat(x, concat(y, z))`.
 */
export interface Semigroup<A> {
  /** Joins two values. Must be associative. */
  concat(x: A, y: A): A;
}

/**
 * A monoid: a semigroup with an `empty` that joins to nothing. The laws, checked by `monoidLaws`:
 *
 * - associativity, as for a semigroup;
 * - left identity: `concat(empty, x)` is `x`;
 * - right identity: `concat(x, empty)` is `x`.
 */
export interface Monoid<A> extends Semigroup<A> {
  /** The value that joins to nothing: `concat(empty, x)` and `concat(x, empty)` are `x`. */
  readonly empty: A;
}

/**
 * Joins a list of values with the monoid's `concat`, starting from its `empty`. The result of an
 * empty list is `empty`. For a lawful monoid the grouping does not matter, so the result is the
 * same however the list is split.
 *
 * @param monoid The monoid to join with.
 * @param values The values to join, in order.
 * @returns The values joined in order, or `empty` when there are none.
 * @example
 * ```ts
 * fold(sumMonoid, [1n, 2n, 3n]); // 6n
 * ```
 */
export function fold<A>(monoid: Monoid<A>, values: readonly A[]): A {
  return values.reduce((joined, value) => monoid.concat(joined, value), monoid.empty);
}

/** Sums of bigints: exact, so the sum is associative for any values. */
export const sumMonoid: Monoid<bigint> = {
  concat: (x, y) => x + y,
  empty: 0n,
};

/** Products of bigints: exact, so the product is associative for any values. */
export const productMonoid: Monoid<bigint> = {
  concat: (x, y) => x * y,
  empty: 1n,
};

/**
 * Sums of numbers, lawful only for safe integers: the sum is associative while every partial sum is
 * a safe integer, that is within `Number.MAX_SAFE_INTEGER` in absolute value. Past that, a partial
 * sum rounds, and the grouping can change the result. Use `sumMonoid` for larger values.
 */
export const safeIntegerSumMonoid: Monoid<number> = {
  concat: (x, y) => x + y,
  empty: 0,
};

/**
 * Products of numbers, lawful only for safe integers: the product is associative while every
 * partial product is a safe integer. Past that, a partial product rounds, and the grouping can
 * change the result. Use `productMonoid` for larger values.
 */
export const safeIntegerProductMonoid: Monoid<number> = {
  concat: (x, y) => x * y,
  empty: 1,
};

/** Strings, joined end to end. */
export const stringMonoid: Monoid<string> = {
  concat: (x, y) => x + y,
  empty: "",
};

/**
 * Lists, joined end to end: the array monoid. Used with `fold`, it collects items in order.
 *
 * @returns The monoid of lists of `A`, whose empty is the empty list.
 */
export const arrayMonoid = <A>(): Monoid<readonly A[]> => ({
  concat: (x, y) => [...x, ...y],
  empty: [],
});

/** Booleans joined with `and`: true when every value is true. The empty value is true. */
export const allMonoid: Monoid<boolean> = {
  concat: (x, y) => x && y,
  empty: true,
};

/** Booleans joined with `or`: true when some value is true. The empty value is false. */
export const anyMonoid: Monoid<boolean> = {
  concat: (x, y) => x || y,
  empty: false,
};

/**
 * The first Some of a list of Maybes: `concat` keeps the left Some, or else the right one.
 *
 * @returns The monoid of Maybes whose empty is None.
 */
export const firstMonoid = <A>(): Monoid<Maybe<A>> => ({
  concat: (x, y) => orElse(x, () => y),
  empty: None.of<A>(),
});

/**
 * The last Some of a list of Maybes: `concat` keeps the right Some, or else the left one.
 *
 * @returns The monoid of Maybes whose empty is None.
 */
export const lastMonoid = <A>(): Monoid<Maybe<A>> => ({
  concat: (x, y) => orElse(y, () => x),
  empty: None.of<A>(),
});
