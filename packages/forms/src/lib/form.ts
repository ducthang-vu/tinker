// Forms: a tree of fields over a signal that holds the form's model.
//
//   const model = signal<Signup>({ name: "", company: "", vat: "" });
//   const p = path<Signup>();
//   const f = form(model, [disabled(p.vat, (signup) => signup.company === "")]);
//
//   f.name().value();          // "": a focus of the model on `name`
//   f.name().value.set("Ada"); // writes the model
//   f.vat().disabled();        // true while there is no company
//
// The tree mirrors the model: each key of a record is a node, one step further. Calling a node
// gives its state; its properties are only the keys of the model, so a key named `value` or
// `disabled` is a node like any other. A node is a field, and a node of a record is also a group:
// what applies to it applies to the nodes under it.
//
// The rules:
//
// - The model stays the only state. A node's value is `focus(model, path)`, so setting the model
//   moves every node, and writing a node writes the model.
// - A node is disabled when a `disabled` rule on its path holds, or when its parent is disabled.
//   A rule reads the whole model, so it can depend on any other field, and it is a computed: it
//   follows the model as it changes.
// - The same node is the same object: `f.address.city === f.address.city`.
// - A node stops where a path does: at a list, at a value that may be `undefined` or `null`, and at
//   a leaf (see `path` in @tinker/functional). Such a node is a field holding that whole value.
// - A key named `then` is not a node, so that a tree is not mistaken for a promise.

import { computed, focus, type ReadonlySignal, type Signal } from "@tinker/core";
import { path, type Path } from "@tinker/functional";

/** What a node of the tree holds: its value, and whether it is disabled. */
export interface FieldState<A> {
  /** The node's part of the model, as a writable signal. Writing it writes the model. */
  readonly value: Signal<A>;
  /** Whether a `disabled` rule holds for this node or for a node above it. */
  readonly disabled: ReadonlySignal<boolean>;
}

/** A value with no keys a node steps into, as for a path. */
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

/** The children of a node: the keys of a plain record but `then`, and none on anything else. */
type Children<S, A> = null extends A
  ? unknown
  : undefined extends A
    ? unknown
    : A extends readonly unknown[]
      ? unknown
      : A extends Leaf
        ? unknown
        : { readonly [K in Exclude<keyof A, "then">]-?: FieldTree<S, A[K]> };

/**
 * A node of a form's tree, over the part `A` of the model `S`. Call it for its state; its
 * properties are the nodes of the keys of `A`.
 */
export type FieldTree<S, A> = (() => FieldState<A>) & Children<S, A>;

/** A form over the model `S`: the root of its tree. `f()` is the state of the whole model. */
export type Form<S> = FieldTree<S, S>;

/** A rule of a form, on the node of one path. Make one with `disabled`. */
export interface FormRule<S> {
  /** What the rule says of its node. */
  readonly kind: "disabled";
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** Whether the rule holds, given the whole model. */
  readonly when: (model: S) => boolean;
}

/**
 * A rule that disables the node of `at`, and every node under it, while `when` holds.
 *
 * @param at The path of the node to disable, from `path<S>()`.
 * @param when Whether the node is disabled, given the whole model. Without it, the node is always
 *   disabled.
 * @returns The rule, to pass to `form`.
 * @example
 * ```ts
 * import { disabled, form } from "@tinker/forms";
 * import { path } from "@tinker/functional";
 *
 * const p = path<Signup>();
 * const f = form(model, [
 *   disabled(p.vat, (signup) => signup.company === ""),
 *   disabled(p.id),
 * ]);
 * ```
 */
export function disabled<S, A>(
  at: Path<S, A, "Lens">,
  when: (model: S) => boolean = () => true,
): FormRule<S> {
  return { kind: "disabled", at: at as Path<S, unknown, "Lens">, when };
}

/** The key Node reads to print a value, as `util.inspect` and test runners do. */
const INSPECT = Symbol.for("nodejs.util.inspect.custom");

/** One node of a form while it is being built: its state, read when the node is first called. */
interface Node {
  /** The node, as the app sees it. */
  readonly tree: object;
  /** The node's state, made once. */
  readonly state: () => FieldState<unknown>;
}

/**
 * A form over `model`: the root of a tree whose nodes mirror the keys of the model. Call a node
 * for its value and whether it is disabled.
 *
 * @param model The signal holding the form's model. It stays the only state.
 * @param rules The rules of the form: `disabled` rules, by path.
 * @returns The root of the form's tree.
 * @example
 * ```ts
 * import { signal } from "@tinker/core";
 * import { disabled, form } from "@tinker/forms";
 * import { path } from "@tinker/functional";
 *
 * interface Signup { readonly name: string; readonly company: string; readonly vat: string }
 *
 * const model = signal<Signup>({ name: "", company: "", vat: "" });
 * const p = path<Signup>();
 * const f = form(model, [disabled(p.vat, (signup) => signup.company === "")]);
 * f.vat().disabled();        // true: there is no company
 * f.name().value.set("Ada"); // model().name is "Ada"
 * ```
 */
export function form<S>(model: Signal<S>, rules: readonly FormRule<S>[] = []): Form<S> {
  const conditions = new Map<Path<S, unknown, "Lens">, ((model: S) => boolean)[]>();
  for (const rule of rules) {
    conditions.set(rule.at, [...(conditions.get(rule.at) ?? []), rule.when]);
  }
  const nodes = new Map<Path<S, unknown, "Lens">, Node>();

  const nodeAt = (at: Path<S, unknown, "Lens">, parent: Node | undefined): Node => {
    const known = nodes.get(at);
    if (known !== undefined) {
      return known;
    }
    const own = conditions.get(at) ?? [];
    let state: FieldState<unknown> | undefined;
    const stateOf = (): FieldState<unknown> => (state ??= {
      value: focus(model, at),
      disabled: computed(() => own.some((when) => when(model()))
        || (parent?.state()
          .disabled() ?? false)),
    });
    const printed = (): string => `field(${String(at)
      .slice("path(".length, -1)})`;
    // The target is the state reader itself, so calling the node calls it. It also holds the
    // symbol keys, since `util.inspect` reads a proxy's target, not the proxy.
    const target = Object.defineProperties(() => stateOf(), {
      [Symbol.toPrimitive]: { value: printed },
      [INSPECT]: { value: printed },
    });
    const node: Node = {
      state: stateOf,
      tree: new Proxy(target, {
        get: (symbols, key) => {
          if (typeof key === "symbol") {
            return (symbols as unknown as Record<symbol, unknown>)[key];
          }
          if (key === "then") {
            return undefined;
          }
          const child = (at as unknown as Record<string, Path<S, unknown, "Lens">>)[key]!;
          return nodeAt(child, node).tree;
        },
      }),
    };
    nodes.set(at, node);
    return node;
  };

  return nodeAt(path<S>() as Path<S, unknown, "Lens">, undefined).tree as Form<S>;
}
