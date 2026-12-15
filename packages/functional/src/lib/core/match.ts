// The case protocol and the eliminators over it. A matchable box has a case name and its arguments
// under MATCHABLE, and `match` (pure) and `use` (effects) read that shape. These eliminators work
// on any tagged union, not only the monads: Either, Maybe and a Tagged fixture alike. A matchable
// box may also implement EQUALS (see monad/monad.ts), but MATCHABLE and EQUALS are separate.

import type { Either, EitherCases } from "../types/either.ts";
import type { Maybe, MaybeCases } from "../types/maybe.ts";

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

/**
 * What a synchronous effect handler may return: nothing, or a value that is not a promise. A
 * promise is refused here, so an async handler cannot sit in the synchronous overload of `use`,
 * where its promise would be dropped.
 */
export type SyncEffectResult
  = | void
    | undefined
    | null
    | boolean
    | number
    | string
    | bigint
    | symbol
    | NotThenable;

/** An object that is not a promise: a promise has a `then` method, which this type rules out. */
type NotThenable = object & {
  /** Never present: a promise has a `then` method, so it is not a synchronous result. */
  readonly then?: undefined;
};

/** The effect handlers of an Either, one per case. */
export interface EitherEffects<T, E> {
  /** The handler `match` calls for a Right. */
  readonly Right: (value: T) => SyncEffectResult;
  /** The handler `match` calls for a Left. */
  readonly Left: (error: E) => SyncEffectResult;
}

/** The effect handlers of a Maybe, one per case. */
export interface MaybeEffects<T> {
  /** The handler `match` calls for a Some. */
  readonly Some: (value: T) => SyncEffectResult;
  /** The handler `match` calls for a None. */
  readonly None: () => SyncEffectResult;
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
