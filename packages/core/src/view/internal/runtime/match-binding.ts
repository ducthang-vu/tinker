// A match binding: shows the branch its subject picks, in the place of a match
// node's anchor. Its patterns extend functional `match`: the box cases (`some`, `none`,
// `ok`, `error`) read a Maybe or an Either through it, and the other patterns test any value.
// The subject is evaluated by the view's watch, so a signal it
// reads changes the branch. The cases are tried in order: a case matches when
// its pattern matches and its guard, if it has one, is truthy. Without a match,
// the default is shown.
//
// A pattern can bind names (`{ status }`): they are signals in the branch's scope,
// so the branch shows the values it matched. A branch is only recreated when the
// case changes; while the same case stays chosen, its bound names are updated.

import type { Injector } from "../../../di/index.ts";
import type { Resource } from "../../../resource/index.ts";
import { computed, type ReadonlySignal, signal, type Signal } from "../../../signals/index.ts";
import type { CompiledMatch, CompiledNode } from "../template/compile.ts";
import { evaluate } from "../template/evaluate.ts";
import type { Literal, Pattern, RelationOperator } from "../template/pattern.ts";
import { Scope, warnShadows } from "../template/scope.ts";
import type { EmbeddedView } from "./embedded-view.ts";
import type { Binding } from "./text-binding.ts";
import type { View } from "./view.ts";
import {
  Left,
  match,
  None,
  Right,
  Some,
  type Either,
  type Maybe,
} from "@tinker/functional";

/** Renders a branch: its body, the scope its names are read from, and its element's injector. */
export type BranchRenderer = (
  body: readonly CompiledNode[],
  scope: Scope,
  injector: Injector,
) => EmbeddedView;

/** A choice: the case (or the default, after the last), its body, and its bound names. */
interface Choice {
  readonly key: number;
  readonly body: readonly CompiledNode[] | undefined;
  readonly bindings: ReadonlyMap<string, unknown>;
}

export class MatchBinding implements Binding {
  /** The index of the shown case (the number of cases for the default), once one is shown. */
  private shownKey: number | undefined;
  private shown: EmbeddedView | undefined;
  /** The names bound by the shown branch: signals, so the branch follows their values. */
  private names = new Map<string, Signal<unknown>>();
  /** Set by `attach`, before the first update. */
  private injector!: Injector;

  /**
   * @param node The match: its subject, cases and default.
   * @param scope The names the subject is read from.
   * @param above The `@let`s declared above the match, which its branches see.
   * @param render Renders the chosen branch.
   */
  constructor(
    private readonly node: CompiledMatch,
    private readonly scope: Scope,
    private readonly above: ReadonlyMap<string, ReadonlySignal<unknown>>,
    private readonly render: BranchRenderer,
  ) {}

  /**
   * Set the injector the branches are created under, and hide the shown branch
   * when `view`, which owns the match, is destroyed.
   */
  attach(view: View, injector: Injector): void {
    this.injector = injector;
    view.addDestroyCallback(() => this.hide());
  }

  /** Evaluate the subject, and show the branch it picks. */
  update(): void {
    const subject = this.node.subject;
    const value = subject === undefined ? undefined : evaluate(subject, this.scope);
    const choice = this.withResourceNames(this.choose(value), value);
    if (choice.key === this.shownKey) {
      // The same case: only the values of its bound names can have changed.
      for (const [name, bound] of choice.bindings) {
        this.names.get(name)!.set(bound);
      }
      return;
    }
    this.shownKey = choice.key;
    this.hide();
    if (choice.body) {
      this.names = new Map([...choice.bindings].map(([name, bound]) => [name, signal(bound)]));
      const lets = new Map(this.above);
      for (const [name, bound] of this.names) {
        lets.set(name, bound);
      }
      // `$value` and `$error` are the framework's, as `$index` is: a nested `@with` has its own.
      const declared = [...this.names.keys()].filter((name) => !RESOURCE_NAMES.includes(name));
      warnShadows(this.scope.component, this.scope.checks, this.above, declared);
      const scope = new Scope(this.scope.component, lets, this.scope.checks);
      this.shown = this.render(choice.body, scope, this.injector);
    }
  }

  /**
   * In a `@with`, the choice with `$value` and `$error` bound too: the resource's value and error,
   * read here so that the branch follows them.
   */
  private withResourceNames(choice: Choice, value: unknown): Choice {
    if (this.node.resource !== true || !isResource(value)) {
      return choice;
    }
    const names: readonly [string, unknown][] = [["$value", value.value()], ["$error", value.error()]];
    return { ...choice, bindings: new Map([...choice.bindings, ...names]) };
  }

  /** The first case whose pattern and guard match the value, or the default. */
  private choose(value: unknown): Choice {
    for (const [key, { pattern, guard, body }] of this.node.cases.entries()) {
      const bindings = matchPattern(pattern, value);
      if (bindings === undefined) {
        continue;
      }
      // The guard runs only now that its pattern matched, so it can read its names.
      if (guard === undefined || Boolean(evaluate(guard, this.guardScope(bindings)))) {
        return { key, body, bindings };
      }
    }
    return { key: this.node.cases.length, body: this.node.default, bindings: new Map() };
  }

  /** The scope a guard reads: the names above the match, and the names its pattern bound. */
  private guardScope(bindings: ReadonlyMap<string, unknown>): Scope {
    const lets = new Map(this.above);
    for (const [name, bound] of bindings) {
      lets.set(name, computed(() => bound));
    }
    return new Scope(this.scope.component, lets, this.scope.checks);
  }

  private hide(): void {
    this.shown?.destroy();
    this.shown = undefined;
    this.names = new Map();
  }
}

/**
 * The names a pattern binds to the value, if the value matches it; undefined if it
 * does not. A match of several parts (an object) binds the names of all its parts.
 */
export function matchPattern(
  pattern: Pattern,
  value: unknown,
): ReadonlyMap<string, unknown> | undefined {
  switch (pattern.kind) {
    case "truthy":
      return Boolean(value) ? new Map() : undefined;
    case "falsy":
      return value ? undefined : new Map();
    case "any":
      return new Map();
    case "value":
      return value === pattern.value ? new Map() : undefined;
    case "type":
      return typeOf(value) === pattern.type ? new Map() : undefined;
    case "compare":
      return compare(pattern.operator, value, pattern.value) ? new Map() : undefined;
    case "bind":
      return new Map([[pattern.name, value]]);
    case "object":
      return matchObject(pattern.fields, value);
    case "array":
      return matchArray(pattern.items, pattern.rest, value);
    case "present":
      return value === null || value === undefined ? undefined : new Map();
    case "alt":
      // The first option that matches gives the names: every option binds the same ones.
      for (const option of pattern.options) {
        const bound = matchPattern(option, value);
        if (bound !== undefined) {
          return bound;
        }
      }
      return undefined;
    case "not":
      return matchPattern(pattern.pattern, value) === undefined ? new Map() : undefined;
    case "range":
      return typeof value === "number"
        && (pattern.min === undefined || value >= pattern.min)
        && (pattern.max === undefined || value <= pattern.max)
        ? new Map()
        : undefined;
    case "absent":
      // matchObject checks a key's absence, since it sees the key. Alone, nothing is absent.
      return undefined;
    case "some":
      return isMaybe(value)
        ? match(value, {
            Some: (inner) => matchPattern(pattern.pattern, inner),
            None: () => undefined,
          })
        : undefined;
    case "none":
      return isMaybe(value)
        ? match(value, { Some: () => undefined, None: () => new Map() })
        : undefined;
    case "ok":
      return isEither(value)
        ? match(value, {
            Left: () => undefined,
            Right: (inner) => matchPattern(pattern.pattern, inner),
          })
        : undefined;
    case "error":
      return isEither(value)
        ? match(value, {
            Left: (error) => matchPattern(pattern.pattern, error),
            Right: () => undefined,
          })
        : undefined;
    case "loading":
    case "empty":
      return resourceCaseOf(value) === pattern.kind ? new Map() : undefined;
    case "failed":
      return resourceCaseOf(value) === "failed"
        ? matchPattern(pattern.pattern, (value as Resource<unknown>).error())
        : undefined;
    case "ready":
      return resourceCaseOf(value) === "ready"
        && (pattern.state === undefined || (value as Resource<unknown>).state() === pattern.state)
        ? matchPattern(pattern.pattern, (value as Resource<unknown>).value())
        : undefined;
    case "as": {
      const bound = matchPattern(pattern.pattern, value);
      return bound === undefined ? undefined : new Map([...bound, [pattern.name, value]]);
    }
    case "regex": {
      if (typeof value !== "string") {
        return undefined;
      }
      const found = new RegExp(pattern.source, pattern.flags)
        .exec(value);
      if (found === null) {
        return undefined;
      }
      // With no named group the map is empty, so the groups are read only when there are names.
      return new Map(pattern.names.map((name): [string, unknown] => [name, found.groups![name]]));
    }
  }
}

/**
 * An array of the length the pattern asks for, with each item matching: at
 * least its items when there is a rest, otherwise exactly them.
 */
function matchArray(
  items: readonly Pattern[],
  rest: string | undefined,
  value: unknown,
): ReadonlyMap<string, unknown> | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  if (rest === undefined ? value.length !== items.length : value.length < items.length) {
    return undefined;
  }
  const bindings = new Map<string, unknown>();
  for (const [index, pattern] of items.entries()) {
    const bound = matchPattern(pattern, value[index]);
    if (!bound) {
      return undefined;
    }
    for (const [name, part] of bound) {
      bindings.set(name, part);
    }
  }
  if (rest !== undefined) {
    bindings.set(rest, value.slice(items.length));
  }
  return bindings;
}

function matchObject(
  fields: readonly { readonly key: string; readonly pattern: Pattern }[],
  value: unknown,
): ReadonlyMap<string, unknown> | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const bindings = new Map<string, unknown>();
  for (const { key, pattern } of fields) {
    if (pattern.kind === "absent") {
      if (key in value) {
        return undefined;
      }
      continue;
    }
    if (!(key in value)) {
      return undefined;
    }
    const bound = matchPattern(pattern, (value as Record<string, unknown>)[key]);
    if (!bound) {
      return undefined;
    }
    for (const [name, part] of bound) {
      bindings.set(name, part);
    }
  }
  return bindings;
}

/** The relation of the subject to a literal, as JavaScript compares them. */
function compare(operator: RelationOperator, left: unknown, right: Literal): boolean {
  switch (operator) {
    case "<":
      return (left as number) < (right as number);
    case "<=":
      return (left as number) <= (right as number);
    case ">":
      return (left as number) > (right as number);
    case ">=":
      return (left as number) >= (right as number);
    case "!==":
      return left !== right;
  }
}

/** `typeof`, except that `null` is its own type, so that `object` does not match it. */
function typeOf(value: unknown): string {
  return value === null ? "null" : typeof value;
}

/**
 * The case of a resource, by its signals, or undefined for a value that is no resource: loading,
 * whatever else it holds; then failed, when it has an error; then empty, while no load or write
 * has supplied its value; and ready. Reading the signals makes the match follow them.
 */
function resourceCaseOf(value: unknown): "loading" | "failed" | "empty" | "ready" | undefined {
  if (!isResource(value)) {
    return undefined;
  }
  if (value.state() === "loading") {
    return "loading";
  }
  if (value.error() !== undefined) {
    return "failed";
  }
  return value.sourced() ? "ready" : "empty";
}

/** The names every branch of a `@with` reads: the resource's value and error. */
const RESOURCE_NAMES: readonly string[] = ["$value", "$error"];

/** Whether a value is a resource: an object with a resource's signals and methods. */
function isResource(value: unknown): value is Resource<unknown> {
  return typeof value === "object" && value !== null
    && ["state", "value", "error", "sourced", "set", "reload"]
      .every((key) => typeof (value as Record<string, unknown>)[key] === "function");
}

/** Whether a value is an Either (of either case). */
function isEither(value: unknown): value is Either<unknown, unknown> {
  return value instanceof Left || value instanceof Right;
}

/** Whether a value is a Maybe (of either case). */
function isMaybe(value: unknown): value is Maybe<unknown> {
  return value instanceof Some || value instanceof None;
}
