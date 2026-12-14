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

import {
  computed,
  focus,
  type ReadonlySignal,
  signal,
  type Signal,
  untracked,
  type WatchScheduler,
  watch,
} from "@tinker/core";
import {
  Emitter,
  fromNullable,
  getOrThrow,
  isEqual as sameValue,
  optic,
  parentOf,
  path,
  type Path,
  type Stream,
} from "@tinker/functional";

/** Who caused a change: the user (through the form's controls), or the code. */
export type EventSource = "ui" | "programmatic";

/** A node's value changed: by the user (`source` "ui"), or by the code. */
export interface ValueChangedEvent<S = unknown> {
  /** The event's kind. */
  readonly kind: "valueChanged";
  /** The node whose value changed. */
  readonly field: FieldTree<S, unknown>;
  /** Who changed it. */
  readonly source: EventSource;
  /** The new value. */
  readonly payload: {
    /** The new value. */
    readonly value: unknown;
  };
}

/** The user left a node (it was touched). Emitted once, the first time. */
export interface TouchedEvent<S = unknown> {
  /** The event's kind. */
  readonly kind: "touched";
  /** The node that was touched. */
  readonly field: FieldTree<S, unknown>;
  /** Who touched it: the user leaving the control, or the code. */
  readonly source: EventSource;
  /** Nothing: the event says only that it happened. */
  readonly payload: undefined;
}

/** A node's status changed: it became valid or invalid. */
export interface StatusChangedEvent<S = unknown> {
  /** The event's kind. */
  readonly kind: "statusChanged";
  /** The node whose status changed. */
  readonly field: FieldTree<S, unknown>;
  /** The new status. */
  readonly payload: {
    /** The new status. */
    readonly status: FieldStatus;
    /** The errors of the node's own rules now. */
    readonly errors: readonly FieldError[];
  };
}

/** A node became disabled, or enabled. Emitted by the node, and by each node above it. */
export interface DisabledChangedEvent<S = unknown> {
  /** The event's kind. */
  readonly kind: "disabledChanged";
  /** The node that became disabled or enabled. */
  readonly field: FieldTree<S, unknown>;
  /** The new state. */
  readonly payload: {
    /** Whether the node is disabled now. */
    readonly disabled: boolean;
    /**
     * While it is disabled: the node whose own rule disables it, which is the node itself or the
     * nearest node above it. None once the node is enabled.
     */
    readonly by: FieldTree<S, unknown> | undefined;
  };
}

/** The form was submitted, by the user or by code. Emitted by the root only. */
export interface SubmittedEvent<S = unknown> {
  /** The event's kind. */
  readonly kind: "submitted";
  /** Who submitted it: the user pressing submit, or the code. */
  readonly source: EventSource;
  /** The form's value at the time of the submit. */
  readonly payload: {
    /** The form's value. */
    readonly value: S;
  };
}

/** The form was reset: its values, its flags, or both. Emitted by the root only. */
export interface ResetEvent {
  /** The event's kind. */
  readonly kind: "reset";
  /** Who reset it: the code (a reset has no control yet). */
  readonly source: EventSource;
  /** Nothing: the event says only that it happened. */
  readonly payload: undefined;
}

/**
 * A change in a form, emitted by the node it is about, and by each node above it, so a parent hears
 * its children. Each kind has its own payload. The form-wide events (`submitted`, `reset`) are
 * emitted by the root only.
 */
export type FormEvent<S = unknown>
  = | ValueChangedEvent<S>
    | TouchedEvent<S>
    | StatusChangedEvent<S>
    | DisabledChangedEvent<S>
    | SubmittedEvent<S>
    | ResetEvent;

/** What a node of the tree holds: its value, and whether it is disabled. */
export interface FieldState<A> {
  /** The node's part of the model, as a writable signal. Writing it writes the model. */
  readonly value: Signal<A>;
  /** Whether a `disabled` rule holds for this node or for a node above it. */
  readonly disabled: ReadonlySignal<boolean>;
  /**
   * Whether the node was touched: marked by `markTouched` on it or on a node under it. A group is
   * touched when any field in it is.
   */
  readonly touched: ReadonlySignal<boolean>;
  /**
   * Whether the user has never changed the node: true until `markChanged` on it or on a node under
   * it. A group is not pristine once any field in it changed. It is never restored: a change the
   * user made stays, even when the value is put back.
   */
  readonly pristine: ReadonlySignal<boolean>;
  /**
   * Whether the form was submitted: by `submit`, or by the user pressing submit on its `<form>`.
   * The same flag on every node of the form.
   */
  readonly submitted: ReadonlySignal<boolean>;
  /** The events of this node and of the nodes under it, as they happen. */
  readonly events: Stream<FormEvent<unknown>, void, Error>;
  /**
   * The errors of the node's own rules, while it is enabled. Empty when there are none. A group's
   * own errors are none of its children's: see `allErrors`.
   */
  readonly errors: ReadonlySignal<readonly FieldError[]>;
  /**
   * The errors of the node and of every node under it, each with its node, while the node is
   * enabled. Empty when there are none: a group is invalid when any field under it is.
   */
  readonly allErrors: ReadonlySignal<readonly NodeError[]>;
  /** Whether the node is valid or invalid: invalid while `allErrors` is not empty. */
  readonly status: ReadonlySignal<FieldStatus>;
  /** Whether the node is valid. */
  readonly valid: ReadonlySignal<boolean>;
  /** Whether the node is invalid. */
  readonly invalid: ReadonlySignal<boolean>;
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
export interface DisabledRule<S> {
  /** The node is disabled while the rule holds. */
  readonly kind: "disabled";
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** Whether the rule holds, given the whole model. */
  readonly when: (model: S) => boolean;
}

/** A rule that a node has a value: while `when` holds, an empty value is an error. */
export interface RequiredRule<S> {
  /** The node must have a value. */
  readonly kind: "required";
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** Whether the rule applies, given the whole model. */
  readonly when: (model: S) => boolean;
}

/** The comparisons a rule can make of a value with a bound. */
export type CompareKind = "greaterThan" | "strictlyGreaterThan" | "smaller" | "strictlySmaller" | "isEqual";

/**
 * A rule that a node's value compares with a bound: while `when` holds, a failing value is an
 * error.
 */
export interface CompareRule<S> {
  /** The comparison the value must pass. */
  readonly kind: CompareKind;
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** The number or date the value is compared with. */
  readonly bound: number | Date;
  /** Whether the rule applies, given the whole model. */
  readonly when: (model: S) => boolean;
}

/**
 * A rule that a text value matches a pattern: while `when` holds, a value that does not match is an
 * error.
 */
export interface RegexRule<S> {
  /** The rule's kind. */
  readonly kind: "regex";
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** The pattern the value must match somewhere. */
  readonly pattern: RegExp;
  /** Whether the rule applies, given the whole model. */
  readonly when: (model: S) => boolean;
}

/**
 * A rule that a text or a list has a length of at least `length` (`minLength`), or at most `length`
 * (`maxLength`). A text counts its characters, a list its items, a set its members.
 */
export interface LengthRule<S> {
  /** The rule's kind: at least, or at most. */
  readonly kind: "minLength" | "maxLength";
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** The length the value must reach, or must not exceed. */
  readonly length: number;
  /** Whether the rule applies, given the whole model. */
  readonly when: (model: S) => boolean;
}

/**
 * A rule of a form, on the node of one path. Make one with `disabled`, `required`, a comparison,
 * `regex`, `email` or a length rule.
 */
export type FormRule<S> = DisabledRule<S>
  | RequiredRule<S>
  | CompareRule<S>
  | RegexRule<S>
  | EmailRule<S>
  | LengthRule<S>;

/** Why a field is invalid: its kind of error, and a message for the user if the rule gives one. */
export interface FieldError {
  /** The kind of error, such as `"required"` or `"greaterThan"`. */
  readonly kind: string;
  /** The bound a comparison failed against, for a comparison error. */
  readonly bound?: number | Date;
  /** The pattern a text failed to match, for a `regex` error. */
  readonly pattern?: RegExp;
  /** The message to show, if the rule gives one. */
  readonly message?: string;
}

/** An error of a node in a form, with the node it is on: the node's own, or one under it. */
export interface NodeError {
  /** The node the error is on. */
  readonly field: FieldTree<unknown, unknown>;
  /** The error. */
  readonly error: FieldError;
}

/** Whether a node is valid or invalid. */
export type FieldStatus = "valid" | "invalid";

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
): DisabledRule<S> {
  return { kind: "disabled", at: at as Path<S, unknown, "Lens">, when };
}

/**
 * A rule that the node of `at` has a value: while `when` holds, a value that is `null`,
 * `undefined`, or an empty string or list is an error of kind `"required"`.
 *
 * @param at The path of the node that must have a value, from `path<S>()`.
 * @param when Whether the rule applies, given the whole model. Without it, the rule always applies.
 * @returns The rule, to pass to `form`.
 * @example
 * ```ts
 * const f = form(model, (p) => [required(p.name), required(p.vat, (s) => s.kind === "business")]);
 * ```
 */
export function required<S, A>(
  at: Path<S, A, "Lens">,
  when: (model: S) => boolean = () => true,
): RequiredRule<S> {
  return { kind: "required", at: at as Path<S, unknown, "Lens">, when };
}

/**
 * A rule that the node of `at` is greater than or equal to `bound`, while `when` holds. An empty
 * value is not compared: `required` reports it.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param bound The number or date the value must not be less than.
 * @param when Whether the rule applies, given the whole model. Without it, the rule always applies.
 * @returns The rule, to pass to `form`.
 */
export function greaterThan<S, A extends number | Date | null | undefined>(
  at: Path<S, A, "Lens">,
  bound: NonNullable<A>,
  when: (model: S) => boolean = () => true,
): CompareRule<S> {
  return { kind: "greaterThan", at: at as Path<S, unknown, "Lens">, bound, when };
}

/**
 * A rule that the node of `at` is strictly greater than `bound`, while `when` holds.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param bound The number or date the value must be greater than.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function strictlyGreaterThan<S, A extends number | Date | null | undefined>(
  at: Path<S, A, "Lens">,
  bound: NonNullable<A>,
  when: (model: S) => boolean = () => true,
): CompareRule<S> {
  return { kind: "strictlyGreaterThan", at: at as Path<S, unknown, "Lens">, bound, when };
}

/**
 * A rule that the node of `at` is less than or equal to `bound`, while `when` holds.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param bound The number or date the value must not be greater than.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function smaller<S, A extends number | Date | null | undefined>(
  at: Path<S, A, "Lens">,
  bound: NonNullable<A>,
  when: (model: S) => boolean = () => true,
): CompareRule<S> {
  return { kind: "smaller", at: at as Path<S, unknown, "Lens">, bound, when };
}

/**
 * A rule that the node of `at` is strictly less than `bound`, while `when` holds.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param bound The number or date the value must be less than.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function strictlySmaller<S, A extends number | Date | null | undefined>(
  at: Path<S, A, "Lens">,
  bound: NonNullable<A>,
  when: (model: S) => boolean = () => true,
): CompareRule<S> {
  return { kind: "strictlySmaller", at: at as Path<S, unknown, "Lens">, bound, when };
}

/**
 * A rule that the node of `at` is text that matches `pattern`, while `when` holds. An empty value
 * is not matched: `required` reports it.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param pattern The pattern the text must match somewhere in it.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function regex<S, A extends string | null | undefined>(
  at: Path<S, A, "Lens">,
  pattern: RegExp,
  when: (model: S) => boolean = () => true,
): RegexRule<S> {
  return { kind: "regex", at: at as Path<S, unknown, "Lens">, pattern, when };
}

/**
 * A rule that the node of `at` is an email address, while `when` holds. The check is a simple one:
 * text with one `@` and a dot after it, with no spaces. It does not check the address exists.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function email<S, A extends string | null | undefined>(
  at: Path<S, A, "Lens">,
  when: (model: S) => boolean = () => true,
): EmailRule<S> {
  return { kind: "email", at: at as Path<S, unknown, "Lens">, pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, when };
}

/** A rule that a text value is an email address: `email`. */
export interface EmailRule<S> {
  /** The rule's kind. */
  readonly kind: "email";
  /** The path of the node the rule is on. */
  readonly at: Path<S, unknown, "Lens">;
  /** The pattern an address must match. */
  readonly pattern: RegExp;
  /** Whether the rule applies, given the whole model. */
  readonly when: (model: S) => boolean;
}

/**
 * A rule that a text, list or set has at least `length` items (characters, for a text), while
 * `when` holds. An empty value is not measured: `required` reports it.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param length The least size the value must have.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function minLength<
  S,
  A extends string | readonly unknown[] | ReadonlySet<unknown> | null | undefined,
>(
  at: Path<S, A, "Lens">,
  length: number,
  when: (model: S) => boolean = () => true,
): LengthRule<S> {
  return { kind: "minLength", at: at as Path<S, unknown, "Lens">, length, when };
}

/**
 * A rule that a text, list or set has at most `length` items (characters, for a text), while
 * `when` holds. An empty value is not measured: `required` reports it.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param length The largest size the value may have.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function maxLength<
  S,
  A extends string | readonly unknown[] | ReadonlySet<unknown> | null | undefined,
>(
  at: Path<S, A, "Lens">,
  length: number,
  when: (model: S) => boolean = () => true,
): LengthRule<S> {
  return { kind: "maxLength", at: at as Path<S, unknown, "Lens">, length, when };
}

/**
 * A rule that the node of `at` equals `bound`, while `when` holds. A date equals a date at the
 * same time.
 *
 * @param at The path of the node, from `path<S>()`.
 * @param bound The number or date the value must equal.
 * @param when Whether the rule applies, given the whole model.
 * @returns The rule, to pass to `form`.
 */
export function isEqual<S, A extends number | Date | null | undefined>(
  at: Path<S, A, "Lens">,
  bound: NonNullable<A>,
  when: (model: S) => boolean = () => true,
): CompareRule<S> {
  return { kind: "isEqual", at: at as Path<S, unknown, "Lens">, bound, when };
}

/** The comparison of a rule's value with its bound, when it holds. */
const holds: Record<CompareKind, (value: number, bound: number) => boolean> = {
  greaterThan: (value, bound) => value >= bound,
  strictlyGreaterThan: (value, bound) => value > bound,
  smaller: (value, bound) => value <= bound,
  strictlySmaller: (value, bound) => value < bound,
  isEqual: (value, bound) => sameValue(value, bound),
};

/**
 * A number or date as a number, for comparing: a date is its time.
 *
 * @param value The number or date.
 * @returns The number.
 */
const asNumber = (value: number | Date): number =>
  (value instanceof Date ? value.getTime() : value);

/** A check of a node: while `when` holds, a value that `fails` gives `error`. */
interface Check {
  /** Whether the check applies, given the whole model. */
  readonly when: (model: unknown) => boolean;
  /** Whether a value fails the check. */
  readonly fails: (value: unknown) => boolean;
  /** The error a failing value gives. */
  readonly error: FieldError;
}

/**
 * The check of a `required` or comparison rule.
 *
 * @param rule The rule.
 * @returns The check it makes.
 */
/**
 * The size a length rule measures: the characters of a text, the items of a list, the members of a
 * set.
 *
 * @param value The text, list or set.
 * @returns Its size.
 */
const sizeOf = (value: unknown): number =>
  value instanceof Set ? value.size : (value as string | readonly unknown[]).length;

const checkOf = <S>(
  rule: RequiredRule<S> | CompareRule<S> | RegexRule<S> | EmailRule<S> | LengthRule<S>,
): Check => {
  if (rule.kind === "required") {
    return { when: rule.when as (model: unknown) => boolean, fails: isMissing, error: { kind: "required" } };
  }
  if (rule.kind === "regex" || rule.kind === "email") {
    return {
      when: rule.when as (model: unknown) => boolean,
      // An empty value is not matched: `required` reports it. `search` ignores a pattern's state.
      fails: (value) => !isMissing(value) && String(value)
        .search(rule.pattern) === -1,
      error: { kind: rule.kind, pattern: rule.pattern },
    };
  }
  // Only a length rule has a `length`: it is narrowed by that, as its kind is two kinds.
  if ("length" in rule) {
    const length = rule.length;
    const tooShort = rule.kind === "minLength";
    return {
      when: rule.when as (model: unknown) => boolean,
      // An empty value is not measured: `required` reports it.
      fails: (value) => !isMissing(value)
        && (tooShort ? sizeOf(value) < length : sizeOf(value) > length),
      error: { kind: rule.kind, bound: length },
    };
  }
  const bound = rule.bound;
  return {
    when: rule.when as (model: unknown) => boolean,
    // An empty value is not compared: `required` reports it.
    fails: (value) => !isMissing(value)
      && !holds[rule.kind](asNumber(value as number | Date), asNumber(bound)),
    error: { kind: rule.kind, bound },
  };
};

/**
 * Whether a value is missing for a `required` rule: `null`, `undefined`, or an empty string or
 * list.
 *
 * @param value The value of a node.
 * @returns Whether the value counts as missing.
 */
const isMissing = (value: unknown): boolean =>
  value === null || value === undefined
  || ((typeof value === "string" || Array.isArray(value)) && value.length === 0);

/** The key Node reads to print a value, as `util.inspect` and test runners do. */
const INSPECT = Symbol.for("nodejs.util.inspect.custom");

/** One node of a form while it is being built: its state, read when the node is first called. */
interface Node {
  /** The node, as the app sees it. */
  readonly tree: FieldTree<unknown, unknown>;
  /** The node's state, made once. */
  readonly state: () => FieldState<unknown>;
  /** The node above this one, or none for the root. */
  readonly parent: Node | undefined;
  /** Whether the node was touched itself, or a node under it was. */
  readonly touched: Signal<boolean>;
  /** Submits the form this node is in: sets its flag, and touches every field made so far. */
  readonly submitForm: () => void;
  /** Emits an event from this node: it reaches this node's stream, and every node above it. */
  readonly emitter: Emitter<FormEvent<unknown>, void, never>;
  /** Puts this node's value back to the value the form started with. */
  readonly resetValue: () => void;
  /** Clears the flags of the form this node is in: its submitted flag, and each field's flags. */
  readonly resetFlags: () => void;
  /** Whether the user changed the node, or a node under it did. Only ever set to false. */
  readonly pristine: Signal<boolean>;
  /** The node whose own rule disables this one: itself, or the nearest node above it. */
  readonly disabledBy: ReadonlySignal<FieldTree<unknown, unknown> | undefined>;
  /**
   * The nodes directly under this one that can be invalid: the nodes of the rules, and the nodes
   * between those and this one. Made when the form is, as the rules are; a signal, so the roll-up
   * reads them as they are.
   */
  readonly children: Signal<readonly Node[]>;
}

/** Each node tree's node, so `markTouched` can reach it from the tree. */
const nodeOf = new WeakMap<object, Node>();

/** Who is changing the form now: the user's control, while `fromUi` runs; the code otherwise. */
let source: EventSource = "programmatic";

/**
 * Runs `fn` as a change by the user: the events it causes say `source` is "ui". Used by the form's
 * own controls (`FormField`, `FormRoot`); an app does not need it.
 *
 * @privateAPI For the form's own directives. An app's change is programmatic.
 * @param fn What the user's change does.
 * @returns What `fn` returns.
 */
export function fromUi<T>(fn: () => T): T {
  const before = source;
  source = "ui";
  try {
    return fn();
  } finally {
    source = before;
  }
}

/**
 * The node a field of a form's tree is.
 *
 * @param field The field, as the form's API gives it.
 * @param caller The name of the function that was given the field, for the error.
 * @returns The node.
 * @throws {Error} When `field` is not a node of a form's tree.
 */
const nodeFor = (field: object, caller: string): Node =>
  getOrThrow(fromNullable(nodeOf.get(field)), () =>
    new Error(`${caller}: the value is not a node of a form's tree`));

/**
 * The node, then each node above it, up to the root of its form.
 *
 * @param node A node of the form.
 * @returns The nodes, from `node` to the root.
 */
const pathUp = (node: Node): readonly Node[] => {
  const chain: Node[] = [];
  for (let current: Node | undefined = node; current !== undefined; current = current.parent) {
    chain.push(current);
  }
  return chain;
};

/**
 * Emits an event from `node`: it reaches the stream of `node`, and of every node above it, so a
 * parent hears its children.
 *
 * @param node The node the event is about.
 * @param event The event.
 */
const emitFrom = (node: Node, event: FormEvent<unknown>): void => {
  pathUp(node)
    .forEach((current) => current.emitter.emit(event));
};

/**
 * Emits the `reset` event of the form a node is in: from its root, once.
 *
 * @param node A node of the form.
 */
const emitReset = (node: Node): void => {
  emitFrom(rootOf(node), { kind: "reset", source, payload: undefined });
};

/**
 * The root of the form a node is in.
 *
 * @param node A node of the form.
 * @returns The root node.
 */
const rootOf = (node: Node): Node => {
  let top = node;
  while (top.parent !== undefined) {
    top = top.parent;
  }
  return top;
};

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
  const checks = new Map<Path<S, unknown, "Lens">, Check[]>();
  for (const rule of rules) {
    if (rule.kind === "disabled") {
      conditions.set(rule.at, [...(conditions.get(rule.at) ?? []), rule.when]);
    } else {
      checks.set(rule.at, [...(checks.get(rule.at) ?? []), checkOf(rule)]);
    }
  }
  const nodes = new Map<Path<S, unknown, "Lens">, Node>();
  // Whether the form was submitted, and every node made, so a submit touches the fields shown.
  const submitted = signal(false);
  const made: Node[] = [];
  const submitForm = (): void => {
    submitted.set(true);
    for (const node of made) {
      node.touched.set(true);
    }
  };
  const resetFlags = (): void => {
    submitted.set(false);
    for (const node of made) {
      node.touched.set(false);
      node.pristine.set(true);
    }
  };
  // The data the form started with: a reset puts a node's value back to its part of this.
  const initial = untracked(() => model());

  // Synchronous: a change is reported as it happens, not later.
  const sync: WatchScheduler = { schedule: (task) => task.run() };

  const nodeAt = (at: Path<S, unknown, "Lens">, parent: Node | undefined): Node => {
    const known = nodes.get(at);
    if (known !== undefined) {
      return known;
    }
    const own = conditions.get(at) ?? [];
    const touched = signal(false);
    const pristine = signal(true);
    const emitter = Emitter.create<FormEvent<unknown>, void, never>();
    const value = focus(model, at);
    const ownDisabled = computed(() => own.some((when) => when(model())));
    const disabledState = computed(() => ownDisabled() || (parent?.state()
      .disabled() ?? false));
    const disabledBy = computed<FieldTree<unknown, unknown> | undefined>(() =>
      (ownDisabled() ? node.tree : parent?.disabledBy()));
    const ownChecks = checks.get(at) ?? [];
    const children = signal<readonly Node[]>([]);
    // A disabled node is not checked: its errors are none.
    const errors = computed<readonly FieldError[]>(() => {
      const current = value();
      if (disabledState()) {
        return [];
      }
      return ownChecks.flatMap((check) =>
        (check.when(model()) && check.fails(current) ? [check.error] : []));
    });
    // The node's own errors, then those under it. A disabled node has none under it either, since
    // the nodes under it are disabled too.
    const allErrors = computed<readonly NodeError[]>(() => [
      ...errors()
        .map((error) => ({ field: node.tree, error })),
      ...children()
        .flatMap((child) => child.state()
          .allErrors()),
    ]);
    const status = computed<FieldStatus>(() => (allErrors().length > 0 ? "invalid" : "valid"));
    const state: FieldState<unknown> = {
      value,
      disabled: disabledState,
      touched: touched.asReadonly(),
      pristine: pristine.asReadonly(),
      submitted: submitted.asReadonly(),
      events: emitter.stream,
      errors,
      allErrors,
      status,
      valid: computed(() => status() === "valid"),
      invalid: computed(() => status() === "invalid"),
    };
    const printed = (): string => `field(${String(at)
      .slice("path(".length, -1)})`;
    // The target is the state reader itself, so calling the node calls it. It also holds the
    // symbol keys, since `util.inspect` reads a proxy's target, not the proxy.
    const target = Object.defineProperties(() => state, {
      [Symbol.toPrimitive]: { value: printed },
      [INSPECT]: { value: printed },
    });
    const node: Node = {
      state: () => state,
      parent,
      touched,
      emitter,
      submitForm,
      resetFlags,
      // Read when reset, not when made: under a value that is null, a node has no part to read yet.
      resetValue: () => model.update((whole) => optic(at)
        .set(optic(at)
          .get(initial), whole)),
      pristine,
      disabledBy,
      children,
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
    made.push(node);
    nodeOf.set(node.tree, node);
    // The node reports its own changes, from the model: by the user or by the app. A node under a
    // value that is null has no part to read, so it has nothing to watch.
    const readable = ((): boolean => {
      try {
        value();
        return true;
      } catch {
        return false;
      }
    })();
    if (readable) {
      // Each run after the first is a change; the first run is the node's start, not reported.
      let started = false;
      watch(() => {
        const current = value();
        if (started) {
          emitFrom(node, {
            kind: "valueChanged",
            field: node.tree,
            source,
            payload: { value: current },
          });
        }
        started = true;
      }, sync);
      let lastStatus: FieldStatus | undefined;
      watch(() => {
        const current = status();
        if (lastStatus !== undefined && lastStatus !== current) {
          emitFrom(node, {
            kind: "statusChanged",
            field: node.tree,
            payload: { status: current, errors: untracked(() => errors()) },
          });
        }
        lastStatus = current;
      }, sync);
      let lastDisabled: boolean | undefined;
      watch(() => {
        const current = disabledState();
        if (lastDisabled !== undefined && lastDisabled !== current) {
          emitFrom(node, {
            kind: "disabledChanged",
            field: node.tree,
            payload: { disabled: current, by: untracked(() => disabledBy()) },
          });
        }
        lastDisabled = current;
      }, sync);
    }
    return node;
  };

  // A rule changes a node that must exist, so a node is made for every rule's path, and for each
  // node between it and the root. The nodes read later are made as the app reads them.
  const ensure = (at: Path<S, unknown, "Lens">): Node => {
    const known = nodes.get(at);
    if (known !== undefined) {
      return known;
    }
    const above = parentOf(at) as Path<S, unknown, "Lens"> | undefined;
    const parent = above === undefined ? undefined : ensure(above);
    const node = nodeAt(at, parent);
    parent?.children.update((list) => [...list, node]);
    return node;
  };
  for (const at of [...checks.keys(), ...conditions.keys()]) {
    ensure(at);
  }
  return ensure(path<S>() as Path<S, unknown, "Lens">).tree as Form<S>;
}

/**
 * Marks a node as touched: the node, and every node above it, so a group is touched when any
 * field in it is. A field is marked when the user leaves its control (see `FormField`).
 *
 * @param field The node of the form's tree to mark.
 * @throws {Error} When `field` is not a node of a form's tree.
 */
export function markTouched<S, A>(field: FieldTree<S, A>): void {
  const node = nodeFor(field, "markTouched");
  const wasTouched = node.touched();
  pathUp(node)
    .forEach((current) => current.touched.set(true));
  if (!wasTouched) {
    emitFrom(node, { kind: "touched", field: node.tree, source, payload: undefined });
  }
}

/**
 * Marks a node as changed by the user: the node, and every node above it, stop being pristine.
 * A change made in code (the model set by the app) is not a change by the user, so it does not
 * mark anything. `FormField` marks the node when the host reports a change.
 *
 * @param field The node of the form's tree that changed.
 * @throws {Error} When `field` is not a node of a form's tree.
 */
export function markChanged<S, A>(field: FieldTree<S, A>): void {
  const node = nodeFor(field, "markChanged");
  pathUp(node)
    .forEach((current) => current.pristine.set(false));
}

/**
 * Submits the form that `field` is in: sets its `submitted` flag, and touches every field made so
 * far, so the fields that are shown show their errors. A form submitted by its `<form>` (the
 * `form` directive) is submitted the same way.
 *
 * @param field A node of the form's tree (the root, or any field).
 * @throws {Error} When `field` is not a node of a form's tree.
 */
export function submit<S, A>(field: FieldTree<S, A>): void {
  const node = nodeFor(field, "submit");
  node.submitForm();
  const top = rootOf(node);
  emitFrom(top, { kind: "submitted", source, payload: { value: top.state()
    .value() } });
}

/**
 * Puts the value of a node back to the value the form started with, and of every node under it
 * (the value of the whole form, for the root). Only the data changes: the flags stay as they are.
 *
 * @param field A node of the form's tree.
 * @throws {Error} When `field` is not a node of a form's tree.
 */
export function resetValues<S, A>(field: FieldTree<S, A>): void {
  const node = nodeFor(field, "resetValues");
  node.resetValue();
  emitReset(node);
}

/**
 * Clears the flags of the form that a node is in: its submitted flag, and every field's touched and
 * pristine flags, so it looks as if nobody has used it. Only the flags change: the values stay.
 *
 * @param field A node of the form's tree.
 * @throws {Error} When `field` is not a node of a form's tree.
 */
export function resetState<S, A>(field: FieldTree<S, A>): void {
  const node = nodeFor(field, "resetState");
  node.resetFlags();
  emitReset(node);
}

/**
 * Resets the form that a node is in: its values go back to the start, and its flags are cleared.
 * The same as `resetValues` and then `resetState`.
 *
 * @param field A node of the form's tree.
 * @throws {Error} When `field` is not a node of a form's tree.
 */
export function reset<S, A>(field: FieldTree<S, A>): void {
  const node = nodeFor(field, "reset");
  node.resetValue();
  node.resetFlags();
  emitReset(node);
}
