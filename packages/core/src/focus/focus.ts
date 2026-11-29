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
//
// A Lens or an Iso gives a plain `Signal<A>`. An Optional gives a `FocusedSignal<A>`: reading it
// gives a `Maybe<A>`, and writing it does nothing while the part is missing. A path (see `path`
// in @tinker/functional) is taken as its optic: `focus(user, path<User>().address.city)`.

import {
  computed,
  type ReadonlySignal,
  type Signal,
  tagSignal,
} from "../signals/index.ts";
import {
  isEqual,
  type Iso,
  type Lens,
  type Maybe,
  optic as opticOf,
  type Optional,
  type Path,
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
 * A writable signal on the part of `source` that a Lens or an Iso reads. Reading it reads the part;
 * writing it updates `source` with a new whole, which shares every branch it did not change.
 *
 * @param source The signal holding the whole.
 * @param optic The Lens or Iso from the whole to the part, or a path of keys (see `path`).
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
): Signal<A>;
/**
 * A writable signal on the part of `source` that an Optional reads: `Some(part)`, or `None` when
 * the whole has no part. Writing it does nothing while the part is missing.
 *
 * @param source The signal holding the whole.
 * @param optic The Optional from the whole to the part, or a path through one (made by
 *   `follow` or `present`).
 * @returns A signal on the part, which may be missing.
 * @example
 * ```ts
 * const line = focus(order, compose(prop<Order>()("lines"), byKey((l: Line) => l.id, 2)));
 * line();                                        // Some(line 2), or None once it is removed
 * line.update((l) => ({ ...l, qty: l.qty + 1 })); // nothing happens once it is removed
 * ```
 */
export function focus<S, A>(
  source: Signal<S>,
  optic: Optional<S, A> | Path<S, A, "Optional">,
): FocusedSignal<A>;
export function focus<S, A>(
  source: Signal<S>,
  optic: Lens<S, A> | Iso<S, A> | Optional<S, A> | Path<S, A>,
): Signal<A> | FocusedSignal<A> {
  const resolved = opticOf(optic as Lens<S, A>) as Lens<S, A> | Iso<S, A> | Optional<S, A>;
  return resolved.kind === "Optional"
    ? focusPart(source, resolved)
    : focusWhole(source, resolved.toLens());
}

/**
 * The focus of a Lens: a plain signal on a part that is always there.
 *
 * @param source The signal holding the whole.
 * @param lens The Lens from the whole to the part.
 * @returns The signal on the part.
 */
function focusWhole<S, A>(source: Signal<S>, lens: Lens<S, A>): Signal<A> {
  return writable(computed(() => lens.get(source())), (fn) => {
    source.update((whole) => lens.modify(fn, whole));
  });
}

/**
 * The focus of an Optional: a signal on a part that may be missing. Two `None`s are equal, so a
 * part that stays missing notifies no one.
 *
 * @param source The signal holding the whole.
 * @param optional The Optional from the whole to the part.
 * @returns The signal on the part.
 */
function focusPart<S, A>(source: Signal<S>, optional: Optional<S, A>): FocusedSignal<A> {
  return writable(computed(() => optional.preview(source()), isEqual), (fn: (part: A) => A) => {
    source.update((whole) => optional.modify(fn, whole));
  });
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
