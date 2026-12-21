// Two protocols, kept apart. A matchable box has a case name and its arguments under MATCHABLE,
// and `match` reads that shape (see match/match.ts). An equatable value knows how to compare itself
// under EQUALS, and `isEqual` reads that protocol. A matchable box may implement EQUALS by reusing
// the case shape, but the two protocols are separate: `isEqual` does not require MATCHABLE.

import { MATCHABLE, type Matchable } from "./match.ts";

/**
 * The type brand: a value of a library type carries its type's name under TYPE. The symbol is
 * registered globally, so every copy of the module reads the same brand. Equality compares it, so
 * a plain object that copies a case's name and arguments is not equal to that case.
 */
export const TYPE: unique symbol = Symbol.for("@tinker/functional/type");

/** The equality protocol: a value that can say whether it equals another value. */
export const EQUALS: unique symbol = Symbol.for("@tinker/functional/equals");

/** A value with its own equality. Matchable boxes implement it through `equalCases`. */
export interface Equatable {
  /** Whether `other` is equal to this value. */
  [EQUALS](other: unknown): boolean;
}

/**
 * A comparison for two values of one built-in type: it answers for a pair of that type, and
 * `undefined` for any other pair.
 */
type Comparer = (a: unknown, b: unknown) => boolean | undefined;

/**
 * The comparer for one built-in type: `equal` decides for a pair of `kind`, and is not asked about
 * any other pair.
 *
 * @param kind The built-in type, e.g. `Date`.
 * @param equal Whether two values of that type are equal.
 * @returns A comparer that answers for pairs of `kind` only.
 */
const comparerFor = <K extends object>(
  kind: abstract new (...args: never[]) => K,
  equal: (a: K, b: K) => boolean,
): Comparer => (a, b) => (a instanceof kind && b instanceof kind ? equal(a, b) : undefined);

/**
 * Whether two Dates hold the same time (an invalid date equals another invalid date).
 *
 * @param a The first Date.
 * @param b The second Date.
 * @returns `true` when the two dates hold the same time.
 */
const dateEqual = (a: Date, b: Date): boolean => isEqual(a.getTime(), b.getTime());

/**
 * Whether a value is an object that is compared by its contents. Primitives and functions are
 * compared by SameValueZero, so a Set or Map finds them with `has` and `get`.
 *
 * @param value The value to check.
 * @returns `true` when `value` is a non-null object.
 */
const isContentful = (value: unknown): boolean => typeof value === "object" && value !== null;

/**
 * Whether two lists match one-to-one: each element of `a` is paired with a distinct element of `b`
 * that is equal to it. The lengths must match. Each element takes the first free partner, which is
 * correct because `equal` is an equivalence.
 *
 * @param a The first list.
 * @param b The second list.
 * @param equal Whether two elements, one from each list, are equal.
 * @returns `true` when every element of `a` has its own equal partner in `b`.
 */
const matchesOneToOne = <T>(
  a: readonly T[],
  b: readonly T[],
  equal: (x: T, y: T) => boolean,
): boolean => {
  const taken = new Set<number>();
  return a.length === b.length && a.every((x) => {
    const partner = b.findIndex((y, index) => !taken.has(index) && equal(x, y));
    if (partner !== -1) {
      taken.add(partner);
    }
    return partner !== -1;
  });
};

/**
 * Whether two Maps have equal keys, each paired with an equal value. A primitive key is found by
 * SameValueZero, and an object key is matched against the other Map's object keys, with its value,
 * as one entry (see `matchesOneToOne`).
 *
 * @param a The first Map.
 * @param b The second Map.
 * @returns `true` when the two Maps are equal.
 */
const mapEqual = (a: Map<unknown, unknown>, b: Map<unknown, unknown>): boolean => {
  const [objectEntries, scalarEntries] = partitionBy([...a], ([key]) => isContentful(key));
  const [otherObjectEntries, otherScalarEntries] = partitionBy(
    [...b],
    ([key]) => isContentful(key),
  );
  return scalarEntries.length === otherScalarEntries.length
    && scalarEntries.every(([key, value]) => b.has(key) && isEqual(value, b.get(key)))
    && matchesOneToOne(objectEntries, otherObjectEntries, entryEqual);
};

/**
 * Whether two Map entries are equal: their keys are equal, and so are their values.
 *
 * @param a The first entry.
 * @param b The second entry.
 * @param a."0"
 * @param a."1"
 * @param b."0"
 * @param b."1"
 * @returns `true` when both the keys and the values are equal.
 */
const entryEqual = (a: [unknown, unknown], b: [unknown, unknown]): boolean =>
  isEqual(a[0], b[0]) && isEqual(a[1], b[1]);

/**
 * Whether two Sets have equal members. A primitive member is found by SameValueZero; an object
 * member is matched one-to-one against the other Set's object members by `isEqual`, so two equal
 * objects in one Set need two equal objects in the other.
 *
 * @param a The first Set.
 * @param b The second Set.
 * @returns `true` when the two Sets are equal.
 */
const setEqual = (a: Set<unknown>, b: Set<unknown>): boolean => {
  const [objectMembers, scalarMembers] = partitionBy([...a], isContentful);
  const [otherObjectMembers, otherScalarMembers] = partitionBy([...b], isContentful);
  return scalarMembers.length === otherScalarMembers.length
    && scalarMembers.every((member) => b.has(member))
    && matchesOneToOne(objectMembers, otherObjectMembers, isEqual);
};

/**
 * Split a list into the items that satisfy `predicate` and the rest.
 *
 * @param list The list to split.
 * @param predicate The test for the first part.
 * @returns A pair: the items that pass, then the items that do not.
 */
const partitionBy = <T>(list: readonly T[], predicate: (item: T) => boolean): [T[], T[]] => [
  list.filter(predicate),
  list.filter((item) => !predicate(item)),
];

/**
 * Whether two arrays have the same length, and at each index either both hold an element that is
 * equal, or both are holes. `every` skips holes, so the indexes are visited explicitly.
 *
 * @param a The first array.
 * @param b The second array.
 * @returns `true` when the two arrays are equal.
 */
const arrayEqual = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length
  && Array.from({ length: a.length }, (_, index) => index)
    .every((index) => (index in a) === (index in b) && isEqual(a[index], b[index]));

/**
 * Built-in objects whose state is not in their enumerable keys (a RegExp's source, an Error's
 * message, a Promise's settlement, a WeakMap's entries). Comparing their keys would call unrelated
 * ones equal, so they stay identity-only, unless they implement EQUALS.
 */
const identityOnly: readonly (abstract new (...args: never[]) => object)[] = [
  RegExp,
  Error,
  Promise,
  WeakMap,
  WeakSet,
  WeakRef,
  ArrayBuffer,
  DataView,
  Boolean,
  Number,
  String,
];

/**
 * Whether two objects with the same prototype have the same own enumerable keys, strings and
 * symbols alike, each with an equal value. #private fields are not compared.
 *
 * @param a The first object.
 * @param b The second object.
 * @returns `true` when the two objects are equal.
 */
const keysEqual = (a: object, b: object): boolean => {
  const keys = enumerableKeys(a);
  return keys.length === enumerableKeys(b).length
    && keys.every((key) => Object.prototype.propertyIsEnumerable.call(b, key)
      && isEqual(Reflect.get(a, key), Reflect.get(b, key)));
};

/**
 * The own enumerable keys of an object, strings and symbols alike: a symbol-keyed field is part of
 * the contents, so two objects that differ only in one are not equal.
 *
 * @param object The object whose keys to list.
 * @returns Its own enumerable keys, in the order `Reflect.ownKeys` gives them.
 */
const enumerableKeys = (object: object): (string | symbol)[] =>
  Reflect.ownKeys(object)
    .filter((key) => Object.prototype.propertyIsEnumerable.call(object, key));

/**
 * The comparison of two objects by their contents. Objects of different prototypes are never
 * equal, so a class's instances compare only with their own class. A built-in with state outside
 * its keys is identity-only, which is the answer `false` here (identity was already checked).
 *
 * @param a The first value.
 * @param b The second value.
 * @returns The verdict for two objects, or `undefined` when either is not an object.
 */
const objectEqual = (a: unknown, b: unknown): boolean | undefined => {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return undefined;
  }
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)
    || identityOnly.some((kind) => a instanceof kind)) {
    return false;
  }
  return keysEqual(a, b);
};

// The built-in types that compare by value, rather than by identity.
const valueComparers: readonly Comparer[] = [
  comparerFor(Date, dateEqual),
  comparerFor(Map, mapEqual),
  comparerFor(Set, setEqual),
  (a, b) => (Array.isArray(a) && Array.isArray(b) ? arrayEqual(a, b) : undefined),
  objectEqual,
];

/**
 * Whether `a` and `b` are equal. A value is equal to itself (NaN to NaN, as SameValueZero says),
 * so reflexivity holds for every value. When either value has the EQUALS protocol, the two sides
 * must agree: each side with EQUALS must answer `true` for the other, so the answer does not
 * depend on the order of the arguments. Otherwise a Date is equal to another with the same time. A
 * Map is equal to one with equal keys, each paired with an equal value: a primitive key is found
 * by SameValueZero, and an object key is matched by `isEqual`, one-to-one with the other Map's
 * object keys (as the pair of key and value). A Set is equal to one with equal members, matched
 * the same way: a primitive by SameValueZero, an object one-to-one by `isEqual`. The matching is
 * O(n²) in the number of object keys or members. An array is equal to one of the same length with
 * equal elements. Any other object is equal to one with the same prototype and the same own
 * enumerable keys, strings and symbols alike, each with an equal value: the default is content, so
 * a type that needs identity implements EQUALS and answers with Object.is. Functions, RegExps,
 * Errors, Promises, WeakMaps, WeakSets, WeakRefs, buffers and boxed primitives have state outside
 * their keys, so they are equal only to themselves. #private fields are not compared. Any other
 * value is equal only to itself, and 0 is equal to -0.
 *
 * Cyclic values terminate: a pair of values already being compared is assumed equal (bisimulation),
 * so two Maps that contain themselves are equal when their structure unfolds the same way.
 *
 * An EQUALS implementation must be reflexive, symmetric and transitive, as an equivalence relation
 * is: this function makes the symmetry hold for mixed pairs, but it cannot check transitivity.
 *
 * @param a The first value.
 * @param b The second value.
 * @returns `true` when the two values are equal.
 * @throws {TypeError} When a value has an EQUALS that is not a function.
 */
export function isEqual(a: unknown, b: unknown): boolean {
  // Validate both before the identity check, so a malformed EQUALS throws even for `isEqual(x, x)`.
  if (hasMalformedEquals(a) || hasMalformedEquals(b)) {
    throw new TypeError("EQUALS must be a function");
  }
  if (a === b || bothNaN(a, b)) {
    return true;
  }
  // A pair already being compared further up is assumed equal: this makes cyclic values terminate,
  // and gives bisimulation. Every comparison is a conjunction, so a difference found anywhere below
  // a pair still makes the outer answer false.
  if (inProgress.some(([x, y]) => x === a && y === b)) {
    return true;
  }
  return assumingInProgress(a, b, () => compareValues(a, b));
}

/**
 * Whether both values are NaN (SameValueZero makes NaN equal to NaN).
 *
 * @param a The first value.
 * @param b The second value.
 * @returns `true` when both are the number NaN.
 */
function bothNaN(a: unknown, b: unknown): boolean {
  return typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b);
}

/** The pairs being compared right now, innermost last: shared by the nested `isEqual` calls. */
const inProgress: [unknown, unknown][] = [];

/**
 * Run `compare` with the pair `(a, b)` on the list of pairs in progress, and take it off after,
 * even when `compare` throws.
 *
 * @param a The first value of the pair.
 * @param b The second value of the pair.
 * @param compare The comparison of the pair.
 * @returns What `compare` returns.
 */
function assumingInProgress(a: unknown, b: unknown, compare: () => boolean): boolean {
  inProgress.push([a, b]);
  try {
    return compare();
  } finally {
    inProgress.pop();
  }
}

/**
 * The comparison of two values, not yet known to be the same identity: EQUALS first, then the
 * built-in value comparers, then identity.
 *
 * @param a The first value.
 * @param b The second value.
 * @returns `true` when the two values are equal.
 */
function compareValues(a: unknown, b: unknown): boolean {
  if (hasEquals(a) || hasEquals(b)) {
    return (!hasEquals(a) || a[EQUALS](b)) && (!hasEquals(b) || b[EQUALS](a));
  }
  return valueComparers.map((compare) => compare(a, b))
    .find((verdict) => verdict !== undefined)
    ?? false;
}

/**
 * Attach the EQUALS protocol to an object, such as a literal. `equals` decides, with the object
 * itself as `self`; it defaults to identity, `Object.is`, so an object that gets no `equals` is
 * equal only to itself. The method is not enumerable, so it is not a field that `isEqual` compares.
 *
 * @example
 * ```ts
 * const token = defineEquality({ id: 1 });
 * const sameId = defineEquality({ id: 1 }, (self, other) =>
 *   typeof other === "object" && other !== null && "id" in other && other.id === self.id);
 * ```
 *
 * @param target The object to attach the protocol to.
 * @param equals Whether the object equals `other`. Defaults to `Object.is` with the object.
 * @returns The same object, with its EQUALS method.
 */
export function defineEquality<T extends object>(
  target: T,
  equals: (self: T, other: unknown) => boolean = (self, other) => Object.is(self, other),
): T & Equatable {
  Object.defineProperty(target, EQUALS, {
    value: (other: unknown): boolean => equals(target, other),
  });
  return target as T & Equatable;
}

/**
 * Equal to a box of the same case whose arguments are equal (by `isEqual`). The matchable
 * boxes use it for their EQUALS method, so nested boxes compare by value.
 *
 * @param self The box that compares itself.
 * @param other The value to compare with.
 * @returns `true` when `other` is a box of the same case with equal arguments.
 */
export function equalCases(self: Matchable, other: unknown): boolean {
  if (typeof other !== "object" || other === null || !(MATCHABLE in other)) {
    return false;
  }
  if (brandOf(self) !== brandOf(other)) {
    return false;
  }
  const mine = self[MATCHABLE];
  const theirs = (other as Matchable)[MATCHABLE];
  return mine.name === theirs.name
    && mine.args.length === theirs.args.length
    && mine.args.every((arg, index) => isEqual(arg, theirs.args[index]));
}

/**
 * Whether the value has the EQUALS protocol.
 *
 * @param value The value to check.
 * @returns `true` when `value` is an object with an EQUALS method.
 * @throws {TypeError} When `value` has an EQUALS that is not a function.
 */
function hasEquals(value: unknown): value is Equatable {
  return typeof value === "object" && value !== null && EQUALS in value && !hasMalformedEquals(value);
}

/**
 * Whether the value has an EQUALS that is not a function: a malformed implementation of the
 * protocol, which `isEqual` rejects.
 *
 * @param value The value to check.
 * @returns `true` when `value` has an EQUALS key whose value is not a function.
 */
function hasMalformedEquals(value: unknown): boolean {
  return typeof value === "object" && value !== null && EQUALS in value
    && typeof (value as Record<symbol, unknown>)[EQUALS] !== "function";
}

/**
 * The type brand of a value: the name its type put under TYPE, or undefined when it has none.
 *
 * @param value The value to read.
 * @returns The brand of `value`.
 */
function brandOf(value: object): unknown {
  return (value as { readonly [TYPE]?: unknown })[TYPE];
}
