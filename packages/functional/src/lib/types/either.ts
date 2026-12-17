// Either<T, E>: a Right holding a T, or a Left holding an E. A Right is the success, and a Left
// is the other case, holding what the caller chose to put there: an error, a reason, or anything
// else. The names follow Haskell's convention. Each case is a class with a private constructor:
// build a case with `Right.of(value)` or `Left.of(error)`, and read a value only with `match`.
//
// A pipeline of steps keeps a success going and sets the Left aside. `map` and `flatMap` run
// their step only on a Right, so the next step gets the value of a success and nothing else:
//
//   const id = parseId("7");                          // Right(7): success
//   const label = map(id, (n) => `user ${n}`);        // Right("user 7"): the step ran
//   const profile = flatMap(id, (n) => loadUser(n));  // loadUser returns an Either, so it joins
//
//   const bad = parseId("x");                         // Left("not a number"): the other case
//   const same = map(bad, (n) => `user ${n}`);        // Left("not a number"): the step was skipped
//
// A Left skips every step after it and reaches the end unchanged. A step that throws is not caught:
// the exception propagates out of `map` or `flatMap`, as it would from any function. To turn a
// throw into a Left, catch it in the step and return a Left, so the choice is visible where it is
// made. `mapLeft` changes what a Left holds, and `match` is where the pipeline ends: it reads the
// value of a Right and what a Left holds.

import { EQUALS, equalCases, TYPE, type Equatable } from "../core/equality.ts";
import { MATCHABLE, match, type Case, type Matchable } from "../core/match.ts";
import { AP, CHAIN, MAP } from "../algebra/symbols.ts";
import { flatMap, map } from "../algebra/functor.ts";
import type { EitherK } from "../algebra/kind.ts";
import { KIND } from "../algebra/symbols.ts";

/**
 * The Right case of {@link Either}: the one `map` and `flatMap` continue on, holding the value a
 * computation produced. Its counterpart is {@link Left}.
 *
 * @example
 * ```ts
 * import { Left, map, Right } from "@tinker/functional";
 *
 * map(Right.of<number, string>(7), (n) => n * 2); // Right(14): the step ran on the Right
 * map(Left.of<number, string>("bad"), (n) => n * 2); // Left("bad"): the step was skipped
 * ```
 *
 * `E` is the error type of the Either this Right belongs to. A Right holds no error, so `E`
 * only reaches the types: through the witness under KIND, which is how a dictionary keeps it.
 */
export class Right<T, E = never> implements Matchable<"Right", readonly [T]>, Equatable {
  /** The witness of this box, for the types only: a declaration with no runtime value. */
  declare readonly [KIND]: EitherK<E>;

  /** The case this Right is, for `match`: its name and its value. */
  readonly [MATCHABLE]: Case<"Right", readonly [T]>;

  /** The type brand: every Either carries "Either", so equality tells it from a plain object. */
  readonly [TYPE] = "Either" as const;

  /**
   * Creates the case. Use `Right.of` instead.
   *
   * @param value The value the Right holds.
   */
  private constructor(value: T) {
    this[MATCHABLE] = { name: "Right", args: [value] };
  }

  /**
   * Whether `other` is a Right holding an equal value.
   *
   * @param other The value to compare with.
   * @returns `true` when `other` is a Right whose value is equal to this one's.
   */
  [EQUALS](other: unknown): boolean {
    return equalCases(this, other);
  }

  /**
   * Maps the value: `f` is applied to it, and a Right holds the result.
   *
   * @param f The function applied to the value.
   * @returns A Right of `f`'s result.
   */
  [MAP]<U>(f: (value: T) => U): Either<U, E> {
    return Right.of<U, E>(f(this[MATCHABLE].args[0]));
  }

  /**
   * Applies the function this Right holds to the value in `fa`: a Left in `fa` is returned, and a
   * Right holds the function's result.
   *
   * @param fa The Either holding the value to apply the function to.
   * @returns `fa` mapped with the function this Right holds.
   */
  [AP]<A, B, F>(this: Right<(value: A) => B, E>, fa: Either<A, F>): Either<B, F> {
    const f = this[MATCHABLE].args[0];
    return fa[CHAIN]((value) => Right.of<B, F>(f(value)));
  }

  /**
   * Chains the value: `f` returns the next Either, and that Either is the result.
   *
   * @param f The function that takes the value and returns the next Either.
   * @returns The Either `f` returned.
   */
  [CHAIN]<U, F>(f: (value: T) => Either<U, F>): Either<U, F> {
    return f(this[MATCHABLE].args[0]);
  }

  /**
   * A success.
   *
   * @param value The value the Right holds.
   * @returns A Right holding `value`.
   */
  static of<T, E = never>(value: T): Either<T, E> {
    return new Right<T, E>(value);
  }
}

/**
 * The Left case of {@link Either}: the one `map` and `flatMap` skip, holding what the caller chose
 * to put there. It reaches the end of the pipeline unchanged. Its counterpart is {@link Right}.
 *
 * @example
 * ```ts
 * import { Left, map, Right } from "@tinker/functional";
 *
 * map(Left.of<string, number>("bad"), (n) => n * 2); // Left("bad"): skipped, so it passes on
 * map(Right.of<number, string>(7), (n) => n * 2); // Right(14): the Right is the one that runs
 * ```
 */
export class Left<E> implements Matchable<"Left", readonly [E]>, Equatable {
  /** The witness of this box, for the types only: a declaration with no runtime value. */
  declare readonly [KIND]: EitherK<E>;

  /** The case this Left is, for `match`: its name and its error. */
  readonly [MATCHABLE]: Case<"Left", readonly [E]>;

  /** The type brand: every Either carries "Either", so equality tells it from a plain object. */
  readonly [TYPE] = "Either" as const;

  /**
   * Creates the case. Use `Left.of` instead.
   *
   * @param error The error the Left holds.
   */
  private constructor(error: E) {
    this[MATCHABLE] = { name: "Left", args: [error] };
  }

  /**
   * Whether `other` is a Left holding an equal error.
   *
   * @param other The value to compare with.
   * @returns `true` when `other` is a Left whose error is equal to this one's.
   */
  [EQUALS](other: unknown): boolean {
    return equalCases(this, other);
  }

  /**
   * Maps the error's Left: a Left is returned unchanged, so the step is skipped.
   *
   * @returns This Left.
   */
  [MAP]<U>(): Either<U, E> {
    return this;
  }

  /**
   * Chains the error's Left: a Left is returned unchanged, so the step is skipped.
   *
   * @returns This Left.
   */
  [CHAIN]<U, F>(): Either<U, E | F> {
    return this;
  }

  /**
   * Applies the function of a Right: a Left has no function, so it is returned unchanged, and the
   * step is skipped.
   *
   * @returns This Left.
   */
  [AP]<B, F>(): Either<B, E | F> {
    return this;
  }

  /**
   * A Left: the other case, holding what the caller chose.
   *
   * @param error The error the Left holds.
   * @returns A Left holding `error`.
   */
  static of<E, T = never>(error: E): Either<T, E> {
    return new Left<E>(error);
  }
}

/**
 * Either: a {@link Right} or a {@link Left}, the two cases of a computation's result. `map` and
 * `flatMap` continue on a Right and skip a Left, so a pipeline of steps runs on the value of a
 * Right, and a Left reaches the end unchanged. Usually a Right is the value a computation
 * produced, and a Left holds what the caller chose to put there, usually an error.
 *
 * @example
 * ```ts
 * import { Left, map, match, Right, type Either } from "@tinker/functional";
 *
 * const parse = (text: string): Either<number, string> =>
 *   /^\d+$/.test(text) ? Right.of(Number(text)) : Left.of("not a number");
 *
 * map(parse("7"), (n) => n * 2); // Right(14): the step ran on the Right
 * map(parse("x"), (n) => n * 2); // Left("not a number"): skipped, the Left passes on
 * match(parse("7"), { Right: (n) => `ok ${n}`, Left: (message) => message }); // "ok 7"
 * ```
 */
export type Either<T, E> = Right<T, E> | Left<E>;

/** The two handlers of a match, named after the cases. */
export type EitherCases<T, E, R> = {
  /** The handler `match` calls for a Right. */
  readonly Right: (value: T) => R;
  /** The handler `match` calls for a Left. */
  readonly Left: (error: E) => R;
};

/**
 * `mapLeft`: data-first `mapLeft(e, f)`, or data-last `mapLeft(f)` for `pipe`.
 *
 * @param self The Either to map.
 * @param f The function applied to what a Left holds.
 * @returns A Right unchanged, or a Left of `f`'s result.
 */
export function mapLeft<T, E, F>(self: Either<T, E>, f: (error: E) => F): Either<T, F>;
export function mapLeft<E, F>(f: (error: E) => F): <T>(self: Either<T, E>) => Either<T, F>;
export function mapLeft(...args: readonly unknown[]): unknown {
  if (args.length === 1) {
    const [f] = args as [(error: unknown) => unknown];
    return (self: Either<unknown, unknown>) => mapLeft(self, f);
  }
  const [self, f] = args as [Either<unknown, unknown>, (error: unknown) => unknown];
  return match<unknown, unknown, Either<unknown, unknown>>(self, {
    Right: () => self,
    Left: (error) => Left.of(f(error)),
  });
}

/**
 * `value` as an Error: an Error as is, anything else wrapped (kept as its `cause`).
 *
 * @param value The thrown or rejected value.
 * @returns `value` itself when it is an Error, otherwise a new Error whose cause is `value`.
 */
export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(describe(value), { cause: value });
}

/**
 * A message for any value: its string form, or a fixed text when it has none (an object with no
 * prototype, or one whose `toString` throws). Never throws, so a failure is always an Error.
 *
 * @param value The value to describe.
 * @returns The value as a string, or the fixed text when it cannot be converted.
 */
function describe(value: unknown): string {
  try {
    return String(value);
  } catch {
    return "a value that cannot be converted to a string";
  }
}

/**
 * The value of a Right. A Left throws its error: this is the one place a predictable error is
 * thrown, at the edge of an API that has no way to return it (use it only there).
 *
 * @param either The Either to read.
 * @returns The value of the Right.
 * @throws The error of the Left.
 */
export function valueOrThrow<T, E>(either: Either<T, E>): T {
  return match<T, E, T>(either, {
    Left: (error) => {
      throw error;
    },
    Right: (value) => value,
  });
}

/**
 * Lifts a function that may throw into one that returns an Either: a Right of its result, or a
 * Left of what it threw. Write the throwing function as a private `_f` and export
 * `f = attempt(_f)`, so callers never see a throw. Without `onError`, the Left is an Error (see
 * `toError`); with it, the Left is whatever `onError` makes of the thrown value, so it can keep a
 * typed error.
 *
 * @param f The function that may throw.
 * @param onError Turns the thrown value into the Left's error. Defaults to `toError`.
 * @returns A function of the same arguments that returns a Right of the result or a Left.
 */
export function attempt<A extends readonly unknown[], T>(
  f: (...args: A) => T,
): (...args: A) => Either<T, Error>;
export function attempt<A extends readonly unknown[], T, E>(
  f: (...args: A) => T,
  onError: (thrown: unknown) => E,
): (...args: A) => Either<T, E>;
export function attempt(
  f: (...args: readonly unknown[]) => unknown,
  onError: (thrown: unknown) => unknown = toError,
): (...args: readonly unknown[]) => Either<unknown, unknown> {
  return (...args) => {
    try {
      return Right.of<unknown, unknown>(f(...args));
    } catch (thrown) {
      return Left.of<unknown, unknown>(onError(thrown));
    }
  };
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
