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
 * @param self The box whose case decides which handler runs.
 * @param cases The effect handler for each case.
 * @example
 * ```ts
 * use(Left.of("offline"), { Right: (value) => show(value), Left: (error) => report(error) });
 * ```
 */
export function use<T, E>(self: Either<T, E>, cases: EitherEffects<T, E>): void;
export function use<T>(self: Maybe<T>, cases: MaybeEffects<T>): void;
export function use(self: Matchable, cases: object): void {
  // Each handler becomes a thunk, so the read is pure and the effect runs once, here.
  const handlers = cases as Record<string, (...args: never[]) => void>;
  const thunks = Object.fromEntries(
    Object.entries(handlers)
      .map(([name, handler]) => [
        name,
        (...args: never[]) => () => handler(...args),
      ]),
  );
  (readCase(self, thunks) as () => void)();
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
 * Whether `a` and `b` are equal. A value with the EQUALS protocol decides for itself. Any other
 * value is equal to another when they are the same value, with NaN equal to NaN and 0 to -0
 * (SameValueZero, the rule `Set` and `Map` use). Objects are equal only to themselves.
 *
 * @param a The first value.
 * @param b The second value.
 * @returns `true` when the two values are equal.
 */
export function isEqual(a: unknown, b: unknown): boolean {
  if (hasEquals(a)) {
    return a[EQUALS](b);
  }
  return a === b || (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b));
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
 */
function hasEquals(value: unknown): value is Equatable {
  return typeof value === "object" && value !== null && EQUALS in value;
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
