// Ready-made optics for plain data: `prop` for a key of a record, `at` for an index of a list,
// and `entry` for the value under a key of a Map. Each one copies only what it changes,
// and returns the whole itself when the new part is the one it already holds (by `Object.is`).

import { None, Some } from "../types/maybe.ts";
import { Lens, Optional } from "./optics.ts";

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
