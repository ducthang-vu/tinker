// Optics: a part of an immutable value, seen through a set of functions that read it and write it
// back. Writing never changes the whole: it returns a new whole, which shares every branch the
// write did not touch.
// did not touch.
//
//   const city = compose(prop<User>()("address"), prop<Address>()("city"));  // Lens<User, string>
//   city.get(user);                // "Paris"
//   city.set("Rome", user);        // a new user, with a new address; the rest is shared
//
// Five kinds, from the strongest to the weakest:
//
// - Iso: the whole and the part are two forms of the same value (`to`, `from`).
// - Lens: the part is always there (`get`, `set`).
// - Prism: the part is one case of a sum, and the whole can be built from it (`preview`, `review`).
// - Optional: the part may be missing (`preview` returns a Maybe; `set` on a whole without the
//   part returns the whole unchanged).
// - Traversal: the whole holds any number of parts, possibly none (`traverse`, over an
//   applicative).
//
// Composing two optics gives the weaker kind of the two. Iso < Lens and Iso < Prism; Lens and
// Prism are each < Optional < Traversal, and a Lens with a Prism gives an Optional (see `compose`).
// and a Lens with a Prism gives an Optional (see `compose`). Every kind can be read as each weaker
// one (`toOptional`, `toTraversal`).
//
// The rule every optic here follows, and that the signals rely on: setting the part to the value
// it already holds returns the same whole, not a copy. A signal holding the whole then sees no
// change, and notifies no one.
//
// The guide, with the composition table, the laws and examples, is README.md in this folder.

import { flatMap, map, type Applicative } from "../algebra/functor.ts";
import type { Kind, Kind1 } from "../algebra/kind.ts";
import { match } from "../core/match.ts";
import { type Cell, cell, cellsToArray, joined } from "./cells.ts";
import { getOrElse, type Maybe, None, Some } from "../types/maybe.ts";

/**
 * An optic whose part is two-way convertible with the whole: `to` reads the part, `from` builds
 * the whole back from it. The Adapter pattern, for values.
 *
 * @example
 * ```ts
 * import { Iso } from "@tinker/functional";
 *
 * const cents = Iso.of((euros: number) => Math.round(euros * 100), (c: number) => c / 100);
 * cents.to(1.5);   // 150
 * cents.from(150); // 1.5
 * ```
 */
export class Iso<S, A> {
  /** The kind of optic, for the types: an Iso is not a Lens or an Optional. */
  readonly kind = "Iso";

  /**
   * Creates the optic. Use `Iso.of` instead.
   *
   * @param to Reads the part from the whole.
   * @param from Builds the whole from the part.
   */
  private constructor(
    readonly to: (whole: S) => A,
    readonly from: (part: A) => S,
  ) {}

  /**
   * An Iso from its two conversions. `to` and `from` must undo each other.
   *
   * @param to Reads the part from the whole.
   * @param from Builds the whole from the part.
   * @returns The Iso.
   */
  static of<S, A>(to: (whole: S) => A, from: (part: A) => S): Iso<S, A> {
    return new Iso(to, from);
  }

  /**
   * The whole with its part changed by `fn`.
   *
   * @param fn Computes the new part from the current one.
   * @param whole The whole to change.
   * @returns The new whole, or `whole` itself when `fn` returns the same part.
   */
  modify(fn: (part: A) => A, whole: S): S {
    return this.toLens()
      .modify(fn, whole);
  }

  /**
   * This Iso as a Lens. Its `set` returns the whole itself, not a rebuilt one, when the part is
   * unchanged.
   *
   * @returns A Lens reading with `to` and writing with `from`.
   */
  toLens(): Lens<S, A> {
    return Lens.of(
      this.to,
      (part, whole) => (Object.is(this.to(whole), part) ? whole : this.from(part)),
    );
  }

  /**
   * This Iso as a Prism: its part is always a case, and the whole is built back with `from`.
   *
   * @returns A Prism previewing with `to` and reviewing with `from`.
   */
  toPrism(): Prism<S, A> {
    return Prism.of((whole) => Some.of(this.to(whole)), (part) => this.from(part));
  }

  /**
   * This Iso as an Optional whose part is always present.
   *
   * @returns An Optional reading with `to` and writing with `from`.
   */
  toOptional(): Optional<S, A> {
    return this.toLens()
      .toOptional();
  }

  /**
   * This Iso as a Traversal over its one part.
   *
   * @returns A Traversal with exactly one focus.
   */
  toTraversal(): Traversal<S, A> {
    return this.toLens()
      .toTraversal();
  }
}

/**
 * An optic whose part is always present: `get` reads it, `set` returns a new whole holding a new
 * part.
 *
 * @example
 * ```ts
 * import { Lens } from "@tinker/functional";
 *
 * const name = Lens.of(
 *   (user: User) => user.name,
 *   (name: string, user: User) => ({ ...user, name }),
 * );
 * name.set("Ada", user); // a new user named Ada
 * ```
 */
export class Lens<S, A> {
  /** The kind of optic, for the types: a Lens is not an Iso or an Optional. */
  readonly kind = "Lens";

  /**
   * Creates the optic. Use `Lens.of` instead.
   *
   * @param get Reads the part from the whole.
   * @param set Returns the whole with a new part.
   */
  private constructor(
    readonly get: (whole: S) => A,
    readonly set: (part: A, whole: S) => S,
  ) {}

  /**
   * A Lens from its two functions. They must obey the lens laws (see `lensLaws` in
   * `@tinker/functional/testing`), and `set` must return `whole` itself when `part` is the one it
   * holds.
   *
   * @param get Reads the part from the whole.
   * @param set Returns the whole with a new part.
   * @returns The Lens.
   */
  static of<S, A>(get: (whole: S) => A, set: (part: A, whole: S) => S): Lens<S, A> {
    return new Lens(get, set);
  }

  /**
   * The whole with its part changed by `fn`.
   *
   * @param fn Computes the new part from the current one.
   * @param whole The whole to change.
   * @returns The new whole, or `whole` itself when `fn` returns the same part.
   */
  modify(fn: (part: A) => A, whole: S): S {
    return this.set(fn(this.get(whole)), whole);
  }

  /**
   * This Lens itself: a Lens is already a Lens. It lets code take an Iso or a Lens alike.
   *
   * @returns This Lens.
   */
  toLens(): Lens<S, A> {
    return this;
  }

  /**
   * This Lens as an Optional whose part is always present.
   *
   * @returns An Optional whose preview is always a Some.
   */
  toOptional(): Optional<S, A> {
    return Optional.of((whole) => Some.of(this.get(whole)), this.set);
  }

  /**
   * This Lens as a Traversal over its one part.
   *
   * @returns A Traversal with exactly one focus.
   */
  toTraversal(): Traversal<S, A> {
    return Traversal.of((app, f, whole) =>
      app.map(f(this.get(whole)), (part) => this.set(part, whole)));
  }
}

/**
 * An optic whose part is one case of a sum: `preview` reads the case as a Maybe, and `review`
 * builds a whole holding a part. The Prism of a Maybe's Some, or of an Either's Right, is the
 * usual example.
 *
 * `set` on a whole that is not that case returns the whole unchanged, as an Optional does: it
 * never switches the case. Use `review` to build a whole from a part.
 *
 * @example
 * ```ts
 * import { right } from "@tinker/functional";
 *
 * const ok = right<number, string>();
 * ok.preview(Right.of<number, string>(7));  // Some(7)
 * ok.review(7);                             // Right(7)
 * ok.set(8, Left.of<string, number>("no")); // the Left, unchanged
 * ```
 */
export class Prism<S, A> {
  /** The kind of optic, for the types: a Prism is not an Iso, a Lens or an Optional. */
  readonly kind = "Prism";

  /**
   * Creates the optic. Use `Prism.of` instead.
   *
   * @param preview Reads the part, if the whole is that case.
   * @param review Builds the whole holding the part.
   */
  private constructor(
    readonly preview: (whole: S) => Maybe<A>,
    readonly review: (part: A) => S,
  ) {}

  /**
   * A Prism from its two functions. They must obey the prism laws (see `prismLaws` in
   * `@tinker/functional/testing`): `preview` of a built whole is the part, and a whole that is the
   * case rebuilds from its own part.
   *
   * @param preview Reads the part, if the whole is that case.
   * @param review Builds the whole holding the part.
   * @returns The Prism.
   */
  static of<S, A>(preview: (whole: S) => Maybe<A>, review: (part: A) => S): Prism<S, A> {
    return new Prism(preview, review);
  }

  /**
   * The whole with its part changed by `fn`, when the whole is that case. A whole that is not the
   * case is returned as it is, and so is the whole when `fn` returns the part it already holds.
   *
   * @param fn Computes the new part from the current one.
   * @param whole The whole to change.
   * @returns The new whole, or `whole` itself when nothing changes.
   */
  modify(fn: (part: A) => A, whole: S): S {
    return this.toOptional()
      .modify(fn, whole);
  }

  /**
   * This Prism as an Optional: `set` builds the case with `review`, unless the whole is not
   * that case
   * (then it returns the whole) or already holds the part (then the same whole).
   *
   * @returns An Optional with this Prism's preview.
   */
  toOptional(): Optional<S, A> {
    return Optional.of(this.preview, (part, whole) => getOrElse(
      map(this.preview(whole), (current) => (Object.is(current, part) ? whole : this.review(part))),
      whole,
    ));
  }

  /**
   * This Prism itself: a Prism is already a Prism. It lets code take an Iso or a Prism alike.
   *
   * @returns This Prism.
   */
  toPrism(): Prism<S, A> {
    return this;
  }

  /**
   * This Prism as a Traversal over its one case: no focus when the whole is another case.
   *
   * @returns A Traversal with at most one focus.
   */
  toTraversal(): Traversal<S, A> {
    return this.toOptional()
      .toTraversal();
  }
}

/**
 * An optic whose part may be missing: `preview` reads it as a Maybe, and `set` replaces it when
 * it is there. On a whole without the part, `set` returns the whole unchanged: it never adds the
 * part.
 *
 * @example
 * ```ts
 * import { at } from "@tinker/functional";
 *
 * const second = at<number>(1);   // an Optional
 * second.preview([1, 2]);         // Some(2)
 * second.preview([1]);            // None
 * second.set(9, [1]);             // [1]: no second item to replace
 * ```
 */
export class Optional<S, A> {
  /** The kind of optic, for the types: an Optional is not an Iso or a Lens. */
  readonly kind = "Optional";

  /**
   * Creates the optic. Use `Optional.of` instead.
   *
   * @param preview Reads the part, if the whole has one.
   * @param set Returns the whole with a new part, or the whole itself when it has no part.
   */
  private constructor(
    readonly preview: (whole: S) => Maybe<A>,
    readonly set: (part: A, whole: S) => S,
  ) {}

  /**
   * An Optional from its two functions. They must obey the optional laws (see `optionalLaws` in
   * `@tinker/functional/testing`): `set` returns `whole` itself when the whole has no part, or
   * when `part` is the one it holds.
   *
   * @param preview Reads the part, if the whole has one.
   * @param set Returns the whole with a new part, or the whole itself when it has no part.
   * @returns The Optional.
   */
  static of<S, A>(preview: (whole: S) => Maybe<A>, set: (part: A, whole: S) => S): Optional<S, A> {
    return new Optional(preview, set);
  }

  /**
   * The whole with its part changed by `fn`, when it has one.
   *
   * @param fn Computes the new part from the current one.
   * @param whole The whole to change.
   * @returns The new whole, or `whole` itself when it has no part or `fn` returns the same one.
   */
  modify(fn: (part: A) => A, whole: S): S {
    return getOrElse(map(this.preview(whole), (part) => this.set(fn(part), whole)), whole);
  }

  /**
   * This Optional itself. It lets code take any optic as an Optional.
   *
   * @returns This Optional.
   */
  toOptional(): Optional<S, A> {
    return this;
  }

  /**
   * This Optional as a Traversal: one focus when the part is there, none when it is not.
   *
   * @returns A Traversal whose traverse writes through `set`.
   */
  toTraversal(): Traversal<S, A> {
    return Traversal.of((app, f, whole) => match(this.preview(whole), {
      Some: (part) => app.map(f(part), (next) => this.set(next, whole)),
      None: () => app.of(whole),
    }));
  }
}

/**
 * A traversal's traverse: it visits each part of the whole, in order, and applies `f` to it in the
 * applicative `app`. It returns the whole rebuilt with the parts `f` returned, in that applicative.
 * It returns the whole itself when every part comes back the same (by `Object.is`).
 */
export type Traverse<S, A> = <F extends Kind1>(
  app: Applicative<F>,
  f: (part: A) => Kind<F, A>,
  whole: S,
) => Kind<F, S>;

/**
 * An optic whose whole holds any number of parts, possibly none: `traverse` visits each one in an
 * applicative, and `modify` and `set` change them all. `toArray` lists the parts in order.
 *
 * A Traversal is the optic of a `traverse` (Haskell's `Traversal`). Its `traverse` is generic over
 * an applicative dictionary (see `Applicative` in `@tinker/functional`), so a Traversal can also
 * collect its parts, or run an effect on each.
 *
 * @example
 * ```ts
 * import { compose, each, prop } from "@tinker/functional";
 *
 * const tags = compose(prop<User>()("tags"), each<string>()); // Traversal<User, string>
 * tags.toArray(user);                 // the tags, in order
 * tags.modify((t) => t.trim(), user); // a new user, with every tag trimmed
 * ```
 */
export class Traversal<S, A> {
  /** The kind of optic, for the types: a Traversal is the weakest kind. */
  readonly kind = "Traversal";

  /**
   * Creates the optic. Use `Traversal.of` instead.
   *
   * @param traverse Visits the parts in an applicative.
   */
  private constructor(readonly traverse: Traverse<S, A>) {}

  /**
   * A Traversal from its traverse. Its traverse must visit each part once, in order, and must
   * return
   * the whole itself when `f` returns each part unchanged. The laws are in `traversalLaws` in
   * `@tinker/functional/testing`.
   *
   * @param traverse Visits the parts in an applicative.
   * @returns The Traversal.
   */
  static of<S, A>(traverse: Traverse<S, A>): Traversal<S, A> {
    return new Traversal(traverse);
  }

  /**
   * The whole with every part changed by `fn`, in order.
   *
   * @param fn Computes the new part from each current one.
   * @param whole The whole to change.
   * @returns The new whole, or `whole` itself when `fn` returns each part it holds.
   */
  modify(fn: (part: A) => A, whole: S): S {
    return this.traverse(identity, fn, whole);
  }

  /**
   * The whole with every part set to `part`.
   *
   * @param part The part to write into each focus.
   * @param whole The whole to change.
   * @returns The new whole, or `whole` itself when every part is already `part`.
   */
  set(part: A, whole: S): S {
    return this.modify(() => part, whole);
  }

  /**
   * The parts of the whole, in order.
   *
   * @param whole The whole to read.
   * @returns The parts, one per focus; empty when there are none.
   */
  toArray(whole: S): readonly A[] {
    return cellsToArray(this.traverse(collecting<A>(), (part) => cell(part), whole));
  }

  /**
   * This Traversal itself: a Traversal is already a Traversal.
   *
   * @returns This Traversal.
   */
  toTraversal(): Traversal<S, A> {
    return this;
  }
}

/** Any single-focus optic: an Iso, a Lens, a Prism or an Optional. */
export type Optic<S, A> = Iso<S, A> | Lens<S, A> | Prism<S, A> | Optional<S, A>;

/**
 * The optic that reads `inner` inside the part `outer` reads. The result is the weaker kind of
 * the two, where Iso < Lens and Iso < Prism, and Lens and Prism each < Optional < Traversal:
 * two Isos give an Iso; Isos and Lenses give a Lens; Isos and Prisms give a Prism; a Lens with a
 * Prism, or any Optional, gives an Optional; a Traversal gives a Traversal.
 *
 * @param outer The optic from the whole to the middle part.
 * @param inner The optic from the middle part to the part.
 * @returns The optic from the whole to the part.
 * @example
 * ```ts
 * import { compose, prop } from "@tinker/functional";
 *
 * const city = compose(prop<User>()("address"), prop<Address>()("city")); // Lens<User, string>
 * ```
 */
export function compose<S, A, B>(outer: Iso<S, A>, inner: Iso<A, B>): Iso<S, B>;
export function compose<S, A, B>(
  outer: Iso<S, A> | Lens<S, A>,
  inner: Iso<A, B> | Lens<A, B>,
): Lens<S, B>;
export function compose<S, A, B>(
  outer: Iso<S, A> | Prism<S, A>,
  inner: Iso<A, B> | Prism<A, B>,
): Prism<S, B>;
export function compose<S, A, B>(outer: Optic<S, A>, inner: Optic<A, B>): Optional<S, B>;
export function compose<S, A, B>(
  outer: Optic<S, A> | Traversal<S, A>,
  inner: Optic<A, B> | Traversal<A, B>,
): Traversal<S, B>;
export function compose<S, A, B>(
  outer: Optic<S, A> | Traversal<S, A>,
  inner: Optic<A, B> | Traversal<A, B>,
): Optic<S, B> | Traversal<S, B> {
  if (outer instanceof Traversal || inner instanceof Traversal) {
    return composeTraversals(outer.toTraversal(), inner.toTraversal());
  }
  if (outer instanceof Iso && inner instanceof Iso) {
    return Iso.of((whole) => inner.to(outer.to(whole)), (part) => outer.from(inner.from(part)));
  }
  if (isLensLike(outer) && isLensLike(inner)) {
    return composeLenses(outer.toLens(), inner.toLens());
  }
  if (isPrismLike(outer) && isPrismLike(inner)) {
    return composePrisms(outer.toPrism(), inner.toPrism());
  }
  return composeOptionals(outer.toOptional(), inner.toOptional());
}

/**
 * Whether an optic is an Iso or a Lens, so it can be read as a Lens.
 *
 * @param optic The optic to test.
 * @returns `true` for an Iso or a Lens.
 */
function isLensLike<S, A>(optic: Optic<S, A>): optic is Iso<S, A> | Lens<S, A> {
  return optic instanceof Iso || optic instanceof Lens;
}

/**
 * Whether an optic is an Iso or a Prism, so it can be read as a Prism.
 *
 * @param optic The optic to test.
 * @returns `true` for an Iso or a Prism.
 */
function isPrismLike<S, A>(optic: Optic<S, A>): optic is Iso<S, A> | Prism<S, A> {
  return optic instanceof Iso || optic instanceof Prism;
}

/**
 * Two Lenses, one inside the other, as one Lens.
 *
 * @param outer The Lens from the whole to the middle part.
 * @param inner The Lens from the middle part to the part.
 * @returns The Lens from the whole to the part.
 */
function composeLenses<S, A, B>(outer: Lens<S, A>, inner: Lens<A, B>): Lens<S, B> {
  return Lens.of(
    (whole) => inner.get(outer.get(whole)),
    (part, whole) => outer.modify((middle) => inner.set(part, middle), whole),
  );
}

/**
 * Two Prisms, one inside the other, as one Prism: the inner case inside the outer one.
 *
 * @param outer The Prism from the whole to the middle part.
 * @param inner The Prism from the middle part to the part.
 * @returns The Prism from the whole to the part.
 */
function composePrisms<S, A, B>(outer: Prism<S, A>, inner: Prism<A, B>): Prism<S, B> {
  return Prism.of(
    (whole) => flatMap(outer.preview(whole), inner.preview),
    (part) => outer.review(inner.review(part)),
  );
}

/**
 * Two Optionals, one inside the other, as one Optional.
 *
 * @param outer The Optional from the whole to the middle part.
 * @param inner The Optional from the middle part to the part.
 * @returns The Optional from the whole to the part.
 */
function composeOptionals<S, A, B>(outer: Optional<S, A>, inner: Optional<A, B>): Optional<S, B> {
  return Optional.of(
    (whole) => flatMap(outer.preview(whole), inner.preview),
    (part, whole) => outer.modify((middle) => inner.set(part, middle), whole),
  );
}

/**
 * Two Traversals, one inside the other: the inner one visits the parts of each middle part of the
 * outer one, in order.
 *
 * @param outer The Traversal from the whole to the middle parts.
 * @param inner The Traversal from a middle part to its parts.
 * @returns The Traversal from the whole to the parts.
 */
function composeTraversals<S, A, B>(
  outer: Traversal<S, A>,
  inner: Traversal<A, B>,
): Traversal<S, B> {
  return Traversal.of((app, f, whole) =>
    outer.traverse(app, (middle) => inner.traverse(app, f, middle), whole));
}

/** The witness of the identity box: the box of a value is the value itself. */
interface IdentityK extends Kind1 {
  /** The argument itself. */
  readonly type: this["arg"];
}

/** The applicative of the identity: a traversal through it modifies each part in place. */
const identity: Applicative<IdentityK> = {
  of: (value) => value,
  map: (box, f) => f(box),
  ap: (ff, fa) => ff(fa),
};

/** The witness of a constant box: the box is always `R`, whatever its argument. */
interface ConstK<R> extends Kind1 {
  /** The constant, whatever the argument. */
  readonly type: R;
}

/**
 * The applicative that collects the parts a traversal visits, in order: its box is the list of
 * parts visited so far, and the functions it holds are dropped.
 * visited so far, and the functions it holds are dropped.
 *
 * @returns The collecting applicative.
 */
function collecting<A>(): Applicative<ConstK<Cell<A> | undefined>> {
  return {
    of: () => undefined,
    map: (box) => box,
    ap: (ff, fa) => joined(ff, fa),
  };
}
