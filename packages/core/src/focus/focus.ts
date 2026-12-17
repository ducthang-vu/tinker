// Focus: a writable signal on one part of another signal's value, through an optic.
//
//   const user = signal<User>({ name: "Ada", address: { city: "Paris", zip: "75001" } });
//   const city = focus(user, compose(prop<User>()("address"), prop<Address>()("city")));
//   city();             // "Paris": the optic's read, as a computed
//   city.set("Rome");   // user.update((u) => optic.set("Rome", u)): the user holds a new address
//
// The source stays the only state: a focus holds nothing of its own. Reading it is a computed
// over the source, and writing it updates the source through the optic. So setting the source
// moves every focus on it, and two focuses on the same part always agree.
//
// The rules a focus relies on are the optics' own (see the optics guide in @tinker/functional):
//
// - Setting a part to the value it holds returns the same whole, so the source sees no change
//   and notifies no one.
// - A write copies only the path to the part, so a focus on another part reads the same value
//   (by `Object.is`) and is not notified either.
// - A focus compares its parts with `Object.is` too, unless an `equal` is given as the last
//   argument (as `computed` takes one). A Lens or an Iso that builds a new object for each read
//   then notifies on every change of its source, so pass `(a, b) => ...` to compare by content.
//
// A Lens or an Iso gives a plain `Signal<A>`. An Optional or a Prism gives a `FocusedSignal<A>`:
// reading it gives a `Maybe<A>`, and writing it does nothing while the part is missing. A Traversal
// gives a `FocusedParts<A>`: reading it lists the parts, and writing it sets or changes every part.
// A path (see `path` in @tinker/functional) is taken as its optic:
// `focus(user, path<User>().address.city)`.
// A focus of a FocusedSignal (`focus(line, qty)`, with `line` an Optional's focus) is a
// FocusedSignal too: it is missing when the outer part is, and a write to it reaches the source
// through the outer focus.

import {
  computed,
  type EqualityFn,
  type ReadonlySignal,
  type Signal,
  tagSignal,
} from "../signals/index.ts";
import {
  flatMap,
  isEqual,
  type Iso,
  type Lens,
  match,
  type Maybe,
  optic as opticOf,
  type Optional,
  type Path,
  type Prism,
  type Traversal,
} from "@tinker/functional";

/**
 * A writable signal on a part that may be missing: the focus of an Optional. Reading it gives
 * `Some(part)` or `None`. Writing it changes the part when it is there, and does nothing when it
 * is not: it never adds the part.
 */
export interface FocusedSignal<A> extends ReadonlySignal<Maybe<A>> {
  /** Set the part, when the source's value has one. Nothing happens if it is missing or equal. */
  set(part: A): void;
  /** Set the part computed from the current one, when the source's value has one. */
  update(fn: (part: A) => A): void;
  /** A read-only view of this focus, safe to hand out. */
  asReadonly(): ReadonlySignal<Maybe<A>>;
}

/**
 * A writable signal on the parts of a Traversal: the focus of a Traversal. Reading it lists the
 * parts, in order; writing it sets every part, or changes each one with a function. A whole with
 * no part reads as `[]`, and a write to it changes nothing.
 */
export interface FocusedParts<A> extends ReadonlySignal<readonly A[]> {
  /** Set every part to `part`. Nothing happens to a part that already holds it. */
  set(part: A): void;
  /** Change each part by `fn`, applied to its current value. */
  update(fn: (part: A) => A): void;
  /** A read-only view of these parts, safe to hand out. */
  asReadonly(): ReadonlySignal<readonly A[]>;
}

/**
 * The focus of a focus: a writable signal on a part of the part that another focus reads. The
 * outer focus is an Optional, so the part may be missing: reading gives `None` then, and writing
 * does nothing. Compose the optics first (`focus(order, compose(line, qty))`) when the whole path
 * is known; this overload is for a focus that is already made.
 *
 * @param source The focus holding the whole, which may be missing.
 * @param optic The Lens, Iso, Optional, Prism or path from its part to the new part.
 * @param equal Decides whether a new part counts as a change (default: by `isEqual`).
 * @returns A signal on the new part, which is missing when the outer part is.
 * @example
 * ```ts
 * const line = focus(order, compose(prop<Order>()("lines"), entry<number, Line>(2)));
 * const qty = focus(line, prop<Line>()("qty"));
 * qty();          // Some(5), or None once line 2 is removed
 * qty.set(6);     // changes line 2's qty, and does nothing once it is removed
 * ```
 */
export function focus<S, A>(
  source: FocusedSignal<S>,
  optic: Lens<S, A> | Iso<S, A> | Optional<S, A> | Prism<S, A> | Path<S, A, "Lens" | "Optional">,
  equal?: EqualityFn<A>,
): FocusedSignal<A>;
/**
 * The parts of a Traversal, under a focus that may be missing: they are `[]` while the outer part
 * is. Writing sets or changes each part that is there.
 *
 * @param source The focus holding the whole, which may be missing.
 * @param optic The Traversal from the whole to its parts, or a path through one.
 * @returns A signal on the parts, which is empty while the outer part is missing.
 */
export function focus<S, A>(
  source: FocusedSignal<S>,
  optic: Traversal<S, A> | Path<S, A, "Traversal">,
): FocusedParts<A>;
/**
 * A writable signal on the part of `source` that a Lens or an Iso reads. Reading it reads the part;
 * writing it updates `source` with a new whole, which shares every branch it did not change.
 *
 * @param source The signal holding the whole.
 * @param optic The Lens or Iso from the whole to the part, or a path of keys (see `path`).
 * @param equal Decides whether a new part counts as a change (default `Object.is`). Pass one to
 *   compare parts by content, when the optic builds a new object for each read.
 * @returns A signal on the part. It is notified only when the part changes.
 * @example
 * ```ts
 * const name = focus(user, prop<User>()("name"));
 * name.set("Eve"); // user() is a new user named Eve
 * ```
 */
export function focus<S, A>(
  source: Signal<S>,
  optic: Lens<S, A> | Iso<S, A> | Path<S, A, "Lens">,
  equal?: EqualityFn<A>,
): Signal<A>;
/**
 * A writable signal on the part of `source` that an Optional or a Prism reads: `Some(part)`, or
 * `None` when the whole has no part (or, for a Prism, is another case). Writing it does nothing
 * while the part is missing.
 *
 * @param source The signal holding the whole.
 * @param optic The Optional or Prism from the whole to the part, or a path through one (made by
 *   `follow` or `present`).
 * @param equal Decides whether a new part counts as a change (default: by `isEqual`).
 * @returns A signal on the part, which may be missing.
 * @example
 * ```ts
 * const line = focus(order, compose(prop<Order>()("lines"), entry<number, Line>(2)));
 * line();                                        // Some(line 2), or None once it is removed
 * line.update((l) => ({ ...l, qty: l.qty + 1 })); // nothing happens once it is removed
 * ```
 */
export function focus<S, A>(
  source: Signal<S>,
  optic: Optional<S, A> | Prism<S, A> | Path<S, A, "Optional">,
  equal?: EqualityFn<A>,
): FocusedSignal<A>;
/**
 * A writable signal on the parts of `source` that a Traversal visits, in order. Reading it lists
 * them; `set` and `update` change every part, and the source keeps the other branches. The parts
 * compare by `isEqual`, so the signal notifies only when a part changes.
 *
 * @param source The signal holding the whole.
 * @param optic The Traversal from the whole to its parts, or a path through one (`each`, `values`).
 * @returns A signal on the parts.
 * @example
 * ```ts
 * const tags = focus(user, compose(prop<User>()("tags"), each<string>())); // Traversal
 * tags();                              // the tags, in order
 * tags.update((t) => t.trim());        // every tag trimmed
 * ```
 */
export function focus<S, A>(
  source: Signal<S>,
  optic: Traversal<S, A> | Path<S, A, "Traversal">,
): FocusedParts<A>;
export function focus<S, A>(
  source: Signal<S> | FocusedSignal<S>,
  optic: Lens<S, A> | Iso<S, A> | Optional<S, A> | Prism<S, A> | Traversal<S, A> | Path<S, A>,
  equal?: EqualityFn<A>,
): Signal<A> | FocusedSignal<A> | FocusedParts<A> {
  const resolved = opticOf(optic as Lens<S, A>) as
    | Lens<S, A>
    | Iso<S, A>
    | Prism<S, A>
    | Optional<S, A>
    | Traversal<S, A>;
  if (resolved.kind === "Traversal") {
    return focusParts(source, resolved);
  }
  if (focusedSignals.has(source)) {
    return focusOfPart(source as FocusedSignal<S>, resolved.toOptional(), equal);
  }
  return resolved.kind === "Optional" || resolved.kind === "Prism"
    ? focusPart(source as Signal<S>, resolved.toOptional(), equal)
    : focusWhole(source as Signal<S>, resolved.toLens(), equal);
}

/** The focus signals made by `focus` on an Optional: the ones a focus of a focus accepts. */
const focusedSignals = new WeakSet<object>();

/**
 * The focus of a Lens: a plain signal on a part that is always there.
 *
 * @param source The signal holding the whole.
 * @param lens The Lens from the whole to the part.
 * @param equal Decides whether a new part counts as a change (default `Object.is`).
 * @returns The signal on the part.
 */
function focusWhole<S, A>(
  source: Signal<S>,
  lens: Lens<S, A>,
  equal: EqualityFn<A> | undefined,
): Signal<A> {
  return writable(computed(() => lens.get(source()), equal), (fn) => {
    source.update((whole) => lens.modify(fn, whole));
  });
}

/**
 * The focus of an Optional: a signal on a part that may be missing. Two `None`s are equal, so a
 * part that stays missing notifies no one.
 *
 * @param source The signal holding the whole.
 * @param optional The Optional from the whole to the part.
 * @param equal Decides whether a new part counts as a change (default: by `isEqual`).
 * @returns The signal on the part.
 */
function focusPart<S, A>(
  source: Signal<S>,
  optional: Optional<S, A>,
  equal: EqualityFn<A> | undefined,
): FocusedSignal<A> {
  return focusedOf(() => optional.preview(source()), maybeEquality(equal), (fn) => {
    source.update((whole) => optional.modify(fn, whole));
  });
}

/**
 * The focus of a focus: a signal on a part of the part that `source` reads. It is missing when
 * the outer part is, and writing it then does nothing (the outer focus ignores the write).
 *
 * @param source The outer focus, holding the whole.
 * @param optional The Optional from the outer part to the new part.
 * @param equal Decides whether a new part counts as a change (default: by `isEqual`).
 * @returns The signal on the new part.
 */
function focusOfPart<S, A>(
  source: FocusedSignal<S>,
  optional: Optional<S, A>,
  equal: EqualityFn<A> | undefined,
): FocusedSignal<A> {
  return focusedOf(
    () => flatMap(source(), (whole) => optional.preview(whole)),
    maybeEquality(equal),
    (fn) => {
      source.update((whole) => optional.modify(fn, whole));
    },
  );
}

/**
 * The focus of a Traversal: the signal on its parts. Over a focus, the parts are `[]` while the
 * outer part is missing, and a write to them does nothing then.
 *
 * @param source The signal, or focus, holding the whole.
 * @param traversal The Traversal from the whole to its parts.
 * @returns The signal on the parts.
 */
function focusParts<S, A>(
  source: Signal<S> | FocusedSignal<S>,
  traversal: Traversal<S, A>,
): FocusedParts<A> {
  if (focusedSignals.has(source)) {
    const focused = source as FocusedSignal<S>;
    return partsOf(
      () => match(focused(), {
        Some: (whole: S) => traversal.toArray(whole),
        None: (): readonly A[] => [],
      }),
      (fn) => {
        focused.update((whole) => traversal.modify(fn, whole));
      },
    );
  }
  const plain = source as Signal<S>;
  return partsOf(() => traversal.toArray(plain()), (fn) => {
    plain.update((whole) => traversal.modify(fn, whole));
  });
}

/**
 * A FocusedParts over a read of the parts and a change to them. The reads compare by `isEqual`, so
 * a list of the same parts notifies no one.
 *
 * @param read Reads the parts.
 * @param modify Changes each part through the source.
 * @returns The focus on the parts.
 */
function partsOf<A>(
  read: () => readonly A[],
  modify: (fn: (part: A) => A) => void,
): FocusedParts<A> {
  return writable(computed(read, isEqual), modify);
}

/**
 * The equality of the reads of a FocusedSignal. Without `equal`, it is `isEqual`, so two missing
 * parts are equal. With one, two parts are equal when `equal` says so, and two missing parts are
 * equal too.
 *
 * @param equal Decides whether two parts are equal, if given.
 * @returns The equality of the reads.
 */
function maybeEquality<A>(equal: EqualityFn<A> | undefined): EqualityFn<Maybe<A>> {
  if (equal === undefined) {
    return isEqual;
  }
  return (a, b) => match(a, {
    Some: (part: A) => match(b, {
      Some: (other: A) => equal(part, other),
      None: () => false,
    }),
    None: () => match(b, { Some: () => false, None: () => true }),
  });
}

/**
 * A FocusedSignal over a read and a write, which compares its reads with `equal`. It is recorded,
 * so `focus` can take it as a source.
 *
 * @param read Reads the part, which may be missing.
 * @param equal Decides whether two reads are equal.
 * @param modify Changes the part through the source.
 * @returns The focused signal.
 */
function focusedOf<A>(
  read: () => Maybe<A>,
  equal: EqualityFn<Maybe<A>>,
  modify: (fn: (part: A) => A) => void,
): FocusedSignal<A> {
  const focused = writable(computed(read, equal), modify);
  focusedSignals.add(focused);
  return focused;
}

/**
 * A read-only signal made writable: `set` and `update` go through `modify`, and the result is
 * tagged as a signal reading the same node as `read`.
 *
 * @param read The signal that reads the part.
 * @param modify Changes the part through the source.
 * @returns The writable signal.
 */
function writable<R, A>(
  read: ReadonlySignal<R>,
  modify: (fn: (part: A) => A) => void,
): ReadonlySignal<R> & {
  set(part: A): void;
  update(fn: (part: A) => A): void;
  asReadonly(): ReadonlySignal<R>;
} {
  return tagSignal(Object.assign(() => read(), {
    set: (part: A) => modify(() => part),
    update: modify,
    asReadonly: () => read,
  }), read);
}
