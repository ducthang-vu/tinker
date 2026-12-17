// Ready-made optics for plain data: `prop` for a key of a record, `at` for an index of a list,
// `entry` for the value under a key of a Map, `each` and `values` for every item of a list or
// every value of a Map, and `some`, `right` and `left` for the cases of Maybe and Either. Each one
// copies only what it changes, and returns the whole itself when the new part is the one it already
// holds (by `Object.is`).

import type { Applicative } from "../algebra/functor.ts";
import { match } from "../core/match.ts";
import { Left, type Either, Right } from "../types/either.ts";
import { None, type Maybe, Some } from "../types/maybe.ts";
import { traverseParts } from "./cells.ts";
import { Lens, Optional, Prism, Traversal } from "./optics.ts";

/**
 * A Lens on one key of a plain record. It is curried, so the record type is given and the key is
 * checked against it: `prop<User>()("name")`. Its `set` copies the record with a spread, so the
 * new whole is a plain object: use it on records, not on class instances.
 *
 * @returns A function from a key of `S` to the Lens on that key.
 * @example
 * ```ts
 * import { prop } from "@tinker/functional";
 *
 * const name = prop<User>()("name");
 * name.get(user);         // user.name
 * name.set("Ada", user);  // { ...user, name: "Ada" }
 * ```
 */
export function prop<S extends object>(): <K extends keyof S>(key: K) => Lens<S, S[K]> {
  return <K extends keyof S>(key: K) => Lens.of<S, S[K]>(
    (whole) => whole[key],
    (part, whole) => (Object.is(whole[key], part) ? whole : { ...whole, [key]: part }),
  );
}

/**
 * An Optional on the item at `index` of a list. The item is missing when `index` is not a whole
 * number from 0 to the length of the list, less one (a negative index does not count from the end),
 * and when the list has a hole there: `set` never fills a hole.
 *
 * @param index The position of the item.
 * @returns The Optional on that item.
 * @example
 * ```ts
 * import { at } from "@tinker/functional";
 *
 * at<string>(1).preview(["a", "b"]);   // Some("b")
 * at<string>(1).set("c", ["a", "b"]);  // ["a", "c"]
 * at<string>(5).set("c", ["a", "b"]);  // ["a", "b"], the same list
 * ```
 */
export function at<T>(index: number): Optional<readonly T[], T> {
  const holds = (list: readonly T[]): boolean =>
    Number.isInteger(index) && index >= 0 && index in list;
  return Optional.of(
    (list) => (holds(list) ? Some.of(list[index] as T) : None.of<T>()),
    (item, list) => (holds(list) && !Object.is(list[index], item)
      ? replaced(list, index, item)
      : list),
  );
}

/**
 * An Optional on the value under `key` in a Map. It follows the key, so it reads the same value
 * after other entries are added or removed. `set` replaces the value of a key that is there, and
 * never changes a key: a Map whose key is missing is returned as it is. Keys compare as the Map
 * compares them (SameValueZero, so `NaN` finds `NaN`).
 *
 * @param key The key of the value.
 * @returns The Optional on that value.
 * @example
 * ```ts
 * import { entry } from "@tinker/functional";
 *
 * const byId = new Map([[1, "a"], [2, "b"]]);
 * entry<number, string>(2).preview(byId);            // Some("b")
 * entry<number, string>(2).set("c", byId).get(2);    // "c"
 * entry<number, string>(3).set("c", byId) === byId;  // true: there is no key 3
 * ```
 */
export function entry<K, V>(key: K): Optional<ReadonlyMap<K, V>, V> {
  return Optional.of(
    (map) => (map.has(key) ? Some.of(map.get(key) as V) : None.of<V>()),
    (value, map) => (map.has(key) && !Object.is(map.get(key), value)
      ? new Map(map)
          .set(key, value)
      : map),
  );
}

/**
 * A copy of `list` with `item` at `index`. Holes elsewhere stay holes.
 *
 * @param list The list to copy.
 * @param index The position to write.
 * @param item The item to write there.
 * @returns The new list.
 */
function replaced<T>(list: readonly T[], index: number, item: T): readonly T[] {
  const copy = list.slice();
  copy[index] = item;
  return copy;
}

/**
 * A Prism on the value of a Some: the Maybe is the case, and `review` makes a Some.
 *
 * @returns The Prism from a Maybe to the value it holds.
 * @example
 * ```ts
 * import { some } from "@tinker/functional";
 *
 * some<number>().preview(Some.of(3)); // Some(3)
 * some<number>().review(3);           // Some(3)
 * ```
 */
export function some<T>(): Prism<Maybe<T>, T> {
  return Prism.of<Maybe<T>, T>(
    (maybe) => maybe,
    (part) => Some.of(part),
  );
}

/**
 * A Prism on the value of a Right: `review` makes a Right holding the value.
 *
 * @returns The Prism from an Either to the value of its Right.
 * @example
 * ```ts
 * import { right } from "@tinker/functional";
 *
 * right<number, string>().preview(Left.of<string, number>("no")); // None
 * ```
 */
export function right<T, E>(): Prism<Either<T, E>, T> {
  return Prism.of<Either<T, E>, T>(
    (either) => match(either, {
      Right: (value) => Some.of(value),
      Left: () => None.of<T>(),
    }),
    (part) => Right.of<T, E>(part),
  );
}

/**
 * A Prism on the error of a Left: `review` makes a Left holding the error.
 *
 * @returns The Prism from an Either to the error of its Left.
 * @example
 * ```ts
 * import { left } from "@tinker/functional";
 *
 * left<number, string>().preview(Left.of<string, number>("no")); // Some("no")
 * ```
 */
export function left<T, E>(): Prism<Either<T, E>, E> {
  return Prism.of<Either<T, E>, E>(
    (either) => match(either, {
      Right: () => None.of<E>(),
      Left: (error) => Some.of(error),
    }),
    (part) => Left.of<E, T>(part),
  );
}

/**
 * A Traversal over every item of a list, in order. `set` or `modify` change all of them; a list
 * whose items come back unchanged is returned as it is.
 *
 * @returns The Traversal over the items of a list.
 * @example
 * ```ts
 * import { each } from "@tinker/functional";
 *
 * each<number>().toArray([1, 2, 3]);                  // [1, 2, 3]
 * each<number>().modify((n) => n * 2, [1, 2, 3]);     // [2, 4, 6]
 * ```
 */
export function each<T>(): Traversal<readonly T[], T> {
  return Traversal.of((app, f, list) => app.map(
    traverseParts(app, f, list),
    (items) => (sameItems(list, items) ? list : items),
  ));
}

/**
 * A Traversal over every value of a Map, in the Map's order. The keys stay as they are; a Map
 * whose values come back unchanged is returned as it is.
 *
 * @returns The Traversal over the values of a Map.
 * @example
 * ```ts
 * import { values } from "@tinker/functional";
 *
 * const scores = new Map([["a", 1], ["b", 2]]);
 * values<string, number>().toArray(scores);                 // [1, 2]
 * values<string, number>().set(0, scores).get("b");         // 0
 * ```
 */
export function values<K, V>(): Traversal<ReadonlyMap<K, V>, V> {
  return Traversal.of((app, f, table) => {
    const keys = [...table.keys()];
    const current = [...table.values()];
    return app.map(
      traverseParts(app, f, current),
      (items) => (sameItems(current, items)
        ? table
        : new Map(keys.map((key, i) => [key, items[i] as V]))),
    );
  });
}

/**
 * Whether two lists hold the same items, position by position (by `Object.is`).
 *
 * @param before The list before the traversal.
 * @param after The list after it.
 * @returns `true` when every position holds the same item.
 */
function sameItems<T>(before: readonly T[], after: readonly T[]): boolean {
  return before.length === after.length && before.every((item, i) => Object.is(item, after[i]));
}
