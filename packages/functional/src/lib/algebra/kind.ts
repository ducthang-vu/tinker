// The type-level witnesses of the library's boxes. A witness stands for a box type without its
// argument, so an applicative dictionary can be typed over a box family: `Kind<MaybeK, A>` is
// `Maybe<A>`. A box declares its witness under the KIND symbol with `declare`, which adds no
// runtime property; `KindOf` reads it back from a box. Nothing is registered by name.

import type { KIND } from "./symbols.ts";
import type { Either } from "../types/either.ts";
import type { Maybe } from "../types/maybe.ts";
import type { Stream } from "../types/stream/stream.ts";
import type { Task } from "../types/stream/task.ts";

/**
 * A witness: an interface whose `type` is a box type over `this["arg"]`, the argument the box
 * holds. A witness is declared by extending this interface, so `this` names the argument.
 */
export interface Kind1 {
  /** The argument the box holds: the value of `Kind<F, A>`. */
  /** The argument the box holds: the value of `Kind<F, A>`. */
  readonly arg: unknown;
  /** The box type over `arg`. */
  readonly type: unknown;
}

/** The box a witness stands for, holding `A`: `Kind<MaybeK, number>` is `Maybe<number>`. */
export type Kind<F extends Kind1, A> = (F & {
  /** The argument, set to `A`. */
  readonly arg: A;
})["type"];

/** The witness a box declares under KIND. A box without one has no witness. */
export type KindOf<B> = B extends {
  /** The witness the box declares under KIND. */
  readonly [KIND]: infer F extends Kind1;
} ? F
  : never;

/** The witness of Maybe: a Some or a None, holding the argument. */
export interface MaybeK extends Kind1 {
  /** A Maybe over the argument. */
  readonly type: Maybe<this["arg"]>;
}

/** The witness of Either with error type `E`: a Right or a Left, holding the argument. */
export interface EitherK<E> extends Kind1 {
  /** An Either over the argument, with error type E. */
  readonly type: Either<this["arg"], E>;
}

/**
 * The witness of a Stream whose end is `R` and whose error type is `E`: its items hold the
 * argument.
 * The `error` property makes E part of the witness's shape, so a Stream with a wider error type
 * does not assign to one with a narrower error type, and the family dictionaries keep E exact.
 */
export interface StreamK<R, E> extends Kind1 {
  /** The error type. Read by assignability, so a wider error does not assign to a narrower one. */
  readonly error: E;
  /** A Stream of the argument as items, ending with R, with error type E. */
  readonly type: Stream<this["arg"], R, E>;
}

/** The witness of a Task with error type `E`: its result holds the argument. */
export interface TaskK<E> extends Kind1 {
  /** The error type. Read by assignability, so a wider error does not assign to a narrower one. */
  readonly error: E;
  /** A Task over the argument, with error type E. */
  readonly type: Task<this["arg"], E>;
}

/** The witness of an array: its elements hold the argument. */
export interface ArrayK extends Kind1 {
  /** An array of the argument. */
  readonly type: readonly this["arg"][];
}
