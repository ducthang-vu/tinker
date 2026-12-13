// Two protocols, kept apart. A matchable box has a case name and its arguments under MATCHABLE,
// and `match` reads that shape. An equatable value knows how to compare itself under EQUALS, and
// `isEqual` reads that protocol. A matchable box may implement EQUALS by reusing the case shape,
// but the two protocols are separate: `isEqual` does not require MATCHABLE.

import type { Either, EitherCases } from "./either.ts";
import type { Maybe, MaybeCases } from "./maybe.ts";

/** The case of a box: its case name, and its arguments in order. */
export const MATCHABLE: unique symbol = Symbol.for("@tinker/functional/matchable");

/** The shape of one case. */
export interface Case<Name extends string, Args extends readonly unknown[]> {
  /** The name of the case, which `match` dispatches on. */
  readonly name: Name;
  /** The values the case holds, in order. */
  readonly args: Args;
}

/** A matchable box: it carries its case under the symbol. Each case class implements it. */
export interface Matchable<
  Name extends string = string,
  Args extends readonly unknown[] = readonly unknown[],
> {
  /** The case this value is, for `match`. */
  readonly [MATCHABLE]: Case<Name, Args>;
}

/**
 * Get out of an Either, handling each case by its constructor name.
 *
 * @param self The Either to read.
 * @param cases The handler for each case, called with the case's value.
 * @returns What the handler of the case returns.
 */
export function match<T, E, R>(self: Either<T, E>, cases: EitherCases<T, E, R>): R;
/**
 * Get out of a Maybe, handling each case by its constructor name.
 *
 * @param self The Maybe to read.
 * @param cases The handler for each case, called with the case's value.
 * @returns What the handler of the case returns.
 */
export function match<T, R>(self: Maybe<T>, cases: MaybeCases<T, R>): R;
export function match(
  self: Matchable,
  cases: Record<string, (...args: never[]) => unknown>,
): unknown {
  return readCase(self, cases);
}

/**
 * The handler for a box's case, called with its arguments: the read `match` and `use` share.
 *
 * @param self The box to read.
 * @param cases The handler for each case name.
 * @returns What the handler of the box's case returns.
 * @throws {Error} When no handler of `cases` is an own property named for the box's case.
 */
function readCase(
  self: Matchable,
  cases: Record<string, (...args: never[]) => unknown>,
): unknown {
  const kase = self[MATCHABLE];
  // An own property only, so a case named "toString" finds no handler on Object.prototype.
  const handler = Object.hasOwn(cases, kase.name) ? cases[kase.name] : undefined;
  if (handler === undefined) {
    throw new Error(`match: no handler for the case ${kase.name}`);
  }
  return handler(...(kase.args as never[]));
}

/** The effect handlers of an Either, one per case. */
export interface EitherEffects<T, E> {
  /** The handler `match` calls for a Right. */
  readonly Right: (value: T) => void;
  /** The handler `match` calls for a Left. */
  readonly Left: (error: E) => void;
}

/** The effect handlers of a Maybe, one per case. */
export interface MaybeEffects<T> {
  /** The handler `match` calls for a Some. */
  readonly Some: (value: T) => void;
  /** The handler `match` calls for a None. */
  readonly None: () => void;
}

/**
 * Run the handler of the box's case, for its effect. An effect is the edge of a program: pure code
 * reads a box with `match` instead, and uses `use` only where something has to happen (a value
 * sent to a subscriber, an error reported).
 *
 * When the handler of the case returns a promise, `use` returns a promise that settles when it
 * does, and rejects when it rejects: `await use(...)` waits for the effect. Handlers that return
 * anything else are run for their effect, and their result is dropped.
 *
 * @param self The box whose case decides which handler runs.
 * @param cases The effect handler for each case. Each handler is either async (returns a promise)
 * or returns nothing; the handlers of one call are all of one kind.
 * @param cases.Right The handler for a Right, when the handlers are async.
 * @param cases.Left The handler for a Left, when the handlers are async.
 * @returns Nothing, or a promise of nothing when the handler of the case is async.
 * @example
 * ```ts
 * use(Left.of("offline"), { Right: (value) => show(value), Left: (error) => report(error) });
 * await use(maybeFile, { Some: async (file) => send(file), None: async () => render() });
 * ```
 */
export function use<T, E>(self: Either<T, E>, cases: {
  /** The async handler for a Right. */
  readonly Right: (value: T) => Promise<void>;
  /** The async handler for a Left. */
  readonly Left: (error: E) => Promise<void>;
}): Promise<void>;
export function use<T>(self: Maybe<T>, cases: {
  /** The async handler for a Some. */
  readonly Some: (value: T) => Promise<void>;
  /** The async handler for a None. */
  readonly None: () => Promise<void>;
}): Promise<void>;
export function use<T, E>(self: Either<T, E>, cases: EitherEffects<T, E>): void;
export function use<T>(self: Maybe<T>, cases: MaybeEffects<T>): void;
export function use(self: Matchable, cases: object): void | Promise<void> {
  // The same read as `match`: the handler of the case runs once. A promise it returns is awaited
  // by the caller, and any other result is dropped. No per-call copy of `cases` is made, since
  // `use` runs for every item and end of a stream.
  const outcome = readCase(self, cases as Record<string, (...args: never[]) => unknown>);
  return outcome instanceof Promise ? outcome.then(() => undefined) : undefined;
}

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
 * Whether two Maps have the same keys (by SameValueZero), each with an equal value.
 *
 * @param a The first Map.
 * @param b The second Map.
 * @returns `true` when the two Maps are equal.
 */
const mapEqual = (a: Map<unknown, unknown>, b: Map<unknown, unknown>): boolean =>
  a.size === b.size && [...a].every(([key, value]) => b.has(key) && isEqual(value, b.get(key)));

/**
 * Whether two Sets have the same members, by SameValueZero.
 *
 * @param a The first Set.
 * @param b The second Set.
 * @returns `true` when the two Sets are equal.
 */
const setEqual = (a: Set<unknown>, b: Set<unknown>): boolean =>
  a.size === b.size && [...a].every((member) => b.has(member));

/**
 * Whether two arrays have the same length, with equal elements at each index.
 *
 * @param a The first array.
 * @param b The second array.
 * @returns `true` when the two arrays are equal.
 */
const arrayEqual = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((item, index) => isEqual(item, b[index]));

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
 * Whether two objects with the same prototype have the same own enumerable string keys, each with
 * an equal value. Symbol keys and #private fields are not compared.
 *
 * @param a The first object.
 * @param b The second object.
 * @returns `true` when the two objects are equal.
 */
const keysEqual = (a: object, b: object): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((key) => Object.prototype.propertyIsEnumerable.call(b, key)
      && isEqual(Reflect.get(a, key), Reflect.get(b, key)));
};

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
 * Whether `a` and `b` are equal. A value is equal to itself (NaN to NaN, as SameValueZero says), so
 * reflexivity holds for every value. When either value has the EQUALS protocol, the two sides must
 * agree: each side with EQUALS must answer `true` for the other, so the answer does not depend on
 * the order of the arguments. Otherwise a Date is equal to another with the same time; a Map to one
 * with the same keys (SameValueZero) and equal values; a Set to one with the same members
 * (SameValueZero). An array is equal to one of the same length with equal elements. Any other
 * object is equal to one with the same prototype and the same own enumerable string keys, each
 * with an equal value: the default is content, so a type that needs identity implements EQUALS and
 * answers with Object.is. Functions, RegExps, Errors, Promises, WeakMaps, WeakSets, WeakRefs,
 * buffers and boxed primitives have state outside their keys, so they are equal only to themselves.
 * #private fields are not compared. Any other value is equal only to itself, and 0 is equal to -0.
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
