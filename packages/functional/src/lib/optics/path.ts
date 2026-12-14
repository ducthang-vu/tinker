// Paths: optics built by naming keys, as you would read the value.
//
//   const p = path<User>();
//   p.address.city                              // the path to user.address.city
//   optic(p.address.city)                       // Lens<User, string>
//   follow(p.lines, at(1)).qty                 // the path to the second line's qty: an Optional
//   present(p.spouse).name                      // the spouse's name, when there is a spouse
//
// A path is a handle, not an optic: its properties are only the keys of the value it reads, so a
// key named `get`, `set` or `kind` is a key like any other. `optic(path)` gives its optic, and
// `focus` (in `@tinker/core`) takes a path as it takes an optic.
//
// The rules:
//
// - A key of a record gives a Lens step, so a path of keys is a Lens. A key that may hold
//   `undefined` or `null` is a Lens too: it reads that value, and setting it sets the key. Setting
//   an optional key to `undefined` keeps the key, holding `undefined`, which TypeScript treats as
//   the same value as a missing key (without `exactOptionalPropertyTypes`).
// - A path stops at a list, and at a value that may be `undefined` or `null`: TypeScript offers no
//   key there. `follow(path, optic)` continues with any optic (`at`, `entry`, `each`, your own),
//   and `present(path)` continues when the value is there. An Optional or a Prism makes the rest
//   of the path an Optional; a Traversal (`each`, `values`) makes it a Traversal, so its keys then
//   read the same key of every part.
// - The same path is the same object: `p.address.city === p.address.city`, even from two calls of
//   `path()`, since a path holds no type at run time. `follow` gives the same path for the same
//   optic object, and `present` always does. So a path can be a key in a Map.
//
// A path reads keys of plain records: a symbol key, or the keys of a Map, a Set or a class
// instance, are not steps of a path (see `prop`). A path prints as its route, such as
// `path(lines[Optional].qty)` or `path(spouse?.name)`.

import { None, Some } from "../types/maybe.ts";
import { prop } from "./accessors.ts";
import { compose, type Iso, Lens, type Optic, Optional, type Prism, Traversal } from "./optics.ts";

/** The key of a path's state: its optic, and the paths that follow it. Never exported. */
const PATH: unique symbol = Symbol("path");

/**
 * The kind of a path's optic: a Lens while every step is one, then an Optional once a step may be
 * missing, and a Traversal once a step visits many parts.
 */
export type PathKind = "Lens" | "Optional" | "Traversal";

/**
 * The type-only brand of a path: the whole it starts from, the part it reads, and its kind.
 *
 * @privateAPI Only the types read it, through `Path`; at run time the property holds the path's
 * state, which nothing outside this file can reach.
 */
export interface PathBrand<S, A, K extends PathKind> {
  /** The whole the path starts from. */
  readonly whole: (whole: S) => S;
  /** The part the path reads. */
  readonly part: (part: A) => A;
  /** The kind of the path's optic. */
  readonly kind: K;
}

/** A value with no keys a path should step into. */
type Leaf
  = | string
    | number
    | boolean
    | bigint
    | symbol
    | Date
    | RegExp
    | ((...args: never[]) => unknown)
    | ReadonlyMap<unknown, unknown>
    | ReadonlySet<unknown>;

/** The keys a path offers on a part: those of a plain record, and none on anything else. */
type Steps<S, A, K extends PathKind> = null extends A
  ? unknown
  : undefined extends A
    ? unknown
    : A extends readonly unknown[]
      ? unknown
      : A extends Leaf
        ? unknown
        : { readonly [P in keyof A]-?: Path<S, A[P], K> };

/**
 * A path from a whole `S` to a part `A`: a handle whose properties are the keys of `A`. Its kind
 * `K` is `"Lens"` while every step is a key, `"Optional"` after `follow` with an Optional or a
 * Prism or after `present`, and `"Traversal"` after `follow` with a Traversal.
 */
export type Path<S, A, K extends PathKind = PathKind>
  = {
    /** The brand that types the path: its whole, its part and its kind. */
    readonly [PATH]: PathBrand<S, A, K>;
  } & Steps<S, A, K>;

/** What a path holds at run time, under PATH. */
interface PathState {
  /** The optic from the root to this path. */
  readonly optic: PathOptic;
  /** The route of the path, for printing: its keys, and its other steps. */
  readonly route: string;
  /** The path this one continues: the path it was made from. None for the root. */
  readonly parent: object | undefined;
  /** The paths made by `follow` from this one, by the optic followed. */
  readonly followed: WeakMap<object, object>;
}

/** The Optional on a value that may be `undefined` or `null`, when it is neither. */
const PRESENT = Optional.of<unknown, unknown>(
  (value) => (value === undefined || value === null ? None.of() : Some.of(value)),
  (part, value) => (value === undefined || value === null || Object.is(value, part)
    ? value
    : part),
);

/** The optic of a path: an Iso is kept as a Lens, so a path is never an Iso or a Prism. */
type PathOptic = Lens<unknown, unknown> | Optional<unknown, unknown> | Traversal<unknown, unknown>;

/**
 * The optic of `from` followed by `next`. Since `from` is never an Iso or a Prism, neither is the
 * result: a Lens when both are Lenses or Isos, an Optional when one is an Optional or a Prism, and
 * a Traversal when either is one.
 *
 * @param from The optic so far.
 * @param next The optic to add.
 * @returns The composed optic.
 */
function extend(
  from: PathOptic,
  next: Optic<unknown, unknown> | Traversal<unknown, unknown>,
): PathOptic {
  return compose(from, next) as PathOptic;
}

/** The key Node reads to print a value, as `util.inspect` and test runners do. */
const INSPECT = Symbol.for("nodejs.util.inspect.custom");

/**
 * A path whose optic is `optic`: a proxy whose keys are its next steps, each made once. It prints
 * as its route, through its symbol keys, which no data key can take.
 *
 * @param optic The optic from the root to this path.
 * @param route The route of the path, for printing.
 * @param parent The path this one continues, or none for the root.
 * @returns The path.
 */
function pathOf(optic: PathOptic, route: string, parent: object | undefined): object {
  const state: PathState = { optic, route, parent, followed: new WeakMap() };
  const steps = new Map<string, object>();
  const printed = (): string => `path(${route})`;
  // The target holds the symbol keys, since `util.inspect` reads a proxy's target, not the proxy.
  const target = Object.create(null, {
    [PATH]: { value: state },
    [Symbol.toPrimitive]: { value: printed },
    [INSPECT]: { value: printed },
  }) as Readonly<Record<symbol, unknown>>;
  const self: object = new Proxy(target, {
    get: (symbols, key) => {
      if (typeof key === "symbol") {
        return symbols[key];
      }
      let step = steps.get(key);
      if (step === undefined) {
        const next = prop<Record<string, unknown>>()(key) as Optic<unknown, unknown>;
        step = pathOf(extend(optic, next), route === "" ? key : `${route}.${key}`, self);
        steps.set(key, step);
      }
      return step;
    },
    has: (symbols, key) => key in symbols,
  });
  return self;
}

/** The root path: the identity Lens. One for every type, since a path holds no type at run time. */
const ROOT = pathOf(Lens.of((whole: unknown) => whole, (part: unknown) => part), "", undefined);

/**
 * The path that reads a whole `S` itself. Its keys are the keys of `S`, each a path one step
 * further.
 *
 * @returns The root path of `S`.
 * @example
 * ```ts
 * import { optic, path } from "@tinker/functional";
 *
 * const p = path<User>();
 * optic(p.address.city).set("Rome", user); // a new user, with a new address
 * ```
 */
export function path<S>(): Path<S, S, "Lens"> {
  return ROOT as Path<S, S, "Lens">;
}

/**
 * The state a path holds.
 *
 * @param from The path.
 * @returns Its optic, and the paths that follow it.
 */
function stateOf(from: Path<unknown, unknown>): PathState {
  return from[PATH] as unknown as PathState;
}

/**
 * The path that continues `from` with `next`: an item of a list (`at`), a value of a Map
 * (`entry`), or any optic of your own. It is an Optional when `next` is an Optional or a Prism,
 * and a Traversal when `next` or `from` is one (`each`, `values`). The same `next` object gives
 * the same path.
 *
 * @param from The path to continue.
 * @param next The optic from the part `from` reads to the next part.
 * @returns The longer path.
 * @example
 * ```ts
 * import { at, each, follow, path } from "@tinker/functional";
 *
 * const second = at<Line>(1);
 * const qty = follow(path<Order>().lines, second).qty; // Path<Order, number, "Optional">
 * const qties = follow(path<Order>().lines, each<Line>()).qty; // Path<Order, number, "Traversal">
 * ```
 */
export function follow<S, A, B>(
  from: Path<S, A, "Traversal">,
  next: Optic<A, B> | Traversal<A, B>,
): Path<S, B, "Traversal">;
export function follow<S, A, B>(
  from: Path<S, A>,
  next: Traversal<A, B>,
): Path<S, B, "Traversal">;
export function follow<S, A, B, K extends PathKind>(
  from: Path<S, A, K>,
  next: Lens<A, B> | Iso<A, B>,
): Path<S, B, K>;
export function follow<S, A, B, K extends "Lens" | "Optional">(
  from: Path<S, A, K>,
  next: Optional<A, B> | Prism<A, B>,
): Path<S, B, "Optional">;
export function follow<S, A, B>(
  from: Path<S, A>,
  next: Optic<A, B> | Traversal<A, B>,
): Path<S, B> {
  const state = stateOf(from as Path<unknown, unknown>);
  let followed = state.followed.get(next);
  if (followed === undefined) {
    const step = next === PRESENT ? "?" : `[${next.kind}]`;
    const composed = extend(state.optic, next as Optic<unknown, unknown>);
    followed = pathOf(composed, `${state.route}${step}`, from);
    state.followed.set(next, followed);
  }
  return followed as Path<S, B>;
}

/**
 * The path that `from` continues: the path it was made from, by a key or by `follow` or `present`.
 * The root path continues none.
 *
 * @param from The path.
 * @returns The path `from` continues, or `undefined` for the root path.
 * @example
 * ```ts
 * import { parentOf, path } from "@tinker/functional";
 *
 * const city = path<User>().address.city;
 * parentOf(city); // path<User>().address
 * ```
 */
export function parentOf<S, A, K extends PathKind>(
  from: Path<S, A, K>,
): Path<S, unknown> | undefined {
  return stateOf(from as Path<unknown, unknown>).parent as Path<S, unknown> | undefined;
}

/**
 * The path that continues `from` when its value is neither `undefined` nor `null`. Writing through
 * it does nothing while the value is missing: it never creates the value.
 *
 * @param from A path to a value that may be `undefined` or `null`.
 * @returns The path to the value when it is there, an Optional. The same `from` gives the same
 *   path.
 * @example
 * ```ts
 * import { optic, path, present } from "@tinker/functional";
 *
 * const spouseName = present(path<User>().spouse).name;
 * optic(spouseName).preview(user); // Some(name), or None without a spouse
 * ```
 */
export function present<S, A, K extends PathKind>(
  from: Path<S, A, K>,
): Path<S, NonNullable<A>, K extends "Traversal" ? "Traversal" : "Optional"> {
  return follow(from as Path<S, A, "Lens">, PRESENT as Optional<A, NonNullable<A>>) as Path<
    S,
    NonNullable<A>,
    K extends "Traversal" ? "Traversal" : "Optional"
  >;
}

/**
 * The optic of a path: a Lens while every step is one, an Optional once a step may be missing, and
 * a Traversal once a step visits many parts. Given an optic, it returns the optic itself, so code
 * can take either.
 *
 * @param from A path, or an optic.
 * @returns The optic from the root of the path to its part, or the optic given.
 * @example
 * ```ts
 * import { optic, path } from "@tinker/functional";
 *
 * optic(path<User>().name).get(user); // user.name
 * ```
 */
export function optic<S, A>(from: Path<S, A, "Lens">): Lens<S, A>;
export function optic<S, A>(from: Path<S, A, "Optional">): Optional<S, A>;
export function optic<S, A>(from: Path<S, A, "Traversal">): Traversal<S, A>;
export function optic<S, A>(from: Lens<S, A>): Lens<S, A>;
export function optic<S, A>(from: Iso<S, A>): Iso<S, A>;
export function optic<S, A>(from: Prism<S, A>): Prism<S, A>;
export function optic<S, A>(from: Optional<S, A>): Optional<S, A>;
export function optic<S, A>(from: Traversal<S, A>): Traversal<S, A>;
export function optic(from: object): object {
  return PATH in from ? stateOf(from as Path<unknown, unknown>).optic : from;
}
