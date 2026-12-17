// The type check of a component's template: TypeScript that reads each expression of the template
// against the component's class, so `tsc` (`npm run typecheck`) reports what the run time would
// only fail on: an unknown member, a call of a field that is not a function, a wrong argument.
//
// The check is a function per component, taking the component as `$c`. Each expression is a
// statement in it, and the template's blocks are blocks of the function, so a name is in scope
// where the template makes it visible. Typed:
// - the component's members (read as `$c["name"]`, so a private member still resolves), `@let`
//   values, and imported template functions (through the class instance); the names of a `@let`'s
//   pattern are typed as a `@case`'s, with `undefined` when the pattern may not match;
// - a `@map`'s items: the list must be an array, and each name its `let` binds is typed from the
//   list's item type, as the run time binds it; its `$`-specials; its `track`, in the row's scope;
// - a `@case`'s names: from the subject, narrowed by the case's pattern (a literal field, a
//   `typeof` test, `present`, the keys an object pattern reads), through `Maybe` and `Either`
//   cases and alternatives too;
// - a `@match` with a subject and no `@default`: its cases must match every value of the
//   subject's type. What each unguarded case leaves of the type is computed in order, and
//   what is left at the end must be `never` (see `RestTypes`);
// - references: `#name` is its element, `##name` the component, `#name="exportAs"` the directive;
// - input bindings: the value fits the input's type, of an owned directive or component;
// - two-way bindings: the signal must be writable, and its value fits the input or property;
// - handlers: called with `$event`, the value of the outputs of that name of the element's
//   directives and component, or else its DOM event.
// A directive the check cannot import (one not exported) is not typed: references to it and
// `$event` on its element are `any`. Of a directive whose base classes it cannot read, only its
// own outputs are known: `$event` of another name is `any`. The `let-` names of a template that
// only outlets of the template render are typed from the contexts they give; those of a template
// the code or another expression may render with any context are `any`.

import { posix } from "node:path";
import type { CompiledNode, Expression } from "@tinker/core/compiler";
import { namesIn } from "@tinker/core/compiler";
import { isSome, match } from "@tinker/functional";
import { intervalOf, NUMBER_HELPERS } from "./number-sets.ts";

/** A template function a component imports: what it is called by, and the class that makes it. */
export interface CheckedFunction {
  /** The name a template calls it by. */
  readonly name: string;
  /** The class's name, as its file exports it. */
  readonly className: string;
  /** The absolute path of the class's file. */
  readonly file: string;
}

/**
 * A directive or component a component imports: what its template's elements name it by, the
 * class that makes it, and what the check reads of it.
 */
export interface CheckedDirective {
  /** The name the importing file gives it: an element's directives are named by it. */
  readonly name: string;
  /** The class's name, as its file exports it. */
  readonly className: string;
  /** The absolute path of the class's file. */
  readonly file: string;
  readonly selector: string;
  readonly exportAs?: string;
  /** Its own and inherited properties and methods: its outputs are among them. */
  readonly members: readonly string[];
  /** Whether `members` has them all: false when its base classes could not be read. */
  readonly allMembers: boolean;
  /** Its inputs, by the name templates give them: the property that holds each. */
  readonly inputs: Readonly<Record<string, string>>;
  /** The names templates give its required inputs, which each element it is on must bind. */
  readonly requiredInputs: readonly string[];
}

/** A component's compiled template, with what it imports: what the check needs. */
export interface CheckedTemplate {
  /** The component's class name, as its file exports it. */
  readonly name: string;
  /** The absolute path of the component's file. */
  readonly file: string;
  readonly nodes: readonly CompiledNode[];
  readonly functions: readonly CheckedFunction[];
  /** The directives and components it imports whose class the check can import. */
  readonly directives: readonly CheckedDirective[];
  /**
   * The template names its file's code queries (`query.optional("row")`), whose templates the
   * code may render with any context; `"any"` when a query's name is not a literal.
   */
  readonly queried: readonly string[] | "any";
}

/** A `@map` node, and what its item is matched with, and its `track`. */
type MapNode = Extract<CompiledNode, { kind: "map" }>;
type Pattern = MapNode["item"];
type CompiledCase = Extract<CompiledNode, { kind: "match" }>["cases"][number];
type Track = MapNode["track"];

/** An element of a compiled template. */
type ElementNode = Extract<CompiledNode, { kind: "element" }>;

/** What the check of a template knows besides its scope: its template functions and directives. */
interface CheckContext {
  /** The names of the template functions the component imports. */
  readonly fns: ReadonlySet<string>;
  /** The class the templates belong to: its static member named after a template types it. */
  readonly owner: string;
  /** The directives and components it imports that are typed, by the name its elements use. */
  readonly directives: ReadonlyMap<string, TypedDirective>;
  /** The outlets that render a template whose `let-` names are typed from them. */
  readonly outlets: Outlets;
}

/**
 * The templates rendered only by outlets of the template: for each, the constants holding the
 * contexts its outlets give; and for each such outlet's element, its constant.
 */
interface Outlets {
  readonly contexts: ReadonlyMap<string, readonly string[]>;
  readonly elements: ReadonlyMap<ElementNode, string>;
}

/** A directive or component the check can type: what it reads of it, and its instance. */
interface TypedDirective {
  readonly info: CheckedDirective;
  /** The constant the check declares as its instance: `$dir_0`. */
  readonly instance: string;
}

/** The local names of a scope: what the template makes visible at a point. */
type Scope = ReadonlySet<string>;

/** The import specifier from the output file to `file` (a `.ts` file): relative, with `./`. */
function specifierOf(outputFile: string, file: string): string {
  const relative = posix.relative(posix.dirname(outputFile), file);
  return relative.startsWith(".") ? relative : `./${relative}`;
}

/**
 * The TypeScript file that checks the templates of the components in one source file. It imports
 * the classes; each component's check is an exported function, `check_<Name>`.
 *
 * @param templates The components of the source file, with their compiled templates.
 * @param outputFile The absolute path of the file written (next to the source).
 * @returns The file's text.
 */
export function checkFileOf(templates: readonly CheckedTemplate[], outputFile: string): string {
  const aliases = new Map<string, string>();
  const imports: string[] = [];
  const aliasOf = (fn: { readonly className: string; readonly file: string }): string => {
    const key = `${fn.file}\0${fn.className}`;
    let alias = aliases.get(key);
    if (alias === undefined) {
      alias = `$cls_${aliases.size}`;
      aliases.set(key, alias);
      imports.push(`import { ${fn.className} as ${alias} } from "${specifierOf(outputFile, fn.file)}";`);
    }
    return alias;
  };
  const checks = templates.map((template) => {
    const declared = template.functions.map((fn) =>
      `  const $fn_${fn.name}: InstanceType<typeof ${aliasOf(fn)}> = null as never;`);
    const directives = new Map(template.directives.map((info, index) =>
      [info.name, { info, instance: `$dir_${index}` }] as const));
    const instances = template.directives.map((info, index) =>
      `  const $dir_${index} = null as never as InstanceType<typeof ${aliasOf(info)}>;`);
    const body = emitNodes(template.nodes, new Set(), {
      fns: new Set(template.functions.map((fn) => fn.name)),
      owner: template.name,
      directives,
      outlets: outletsOf(template.nodes, template.queried),
    });
    return [
      `export function check_${template.name}($c: ${template.name}): void {`,
      "  const $flow = (...fns: any[]): any => fns;",
      ...declared,
      ...instances,
      ...body.map((line) => `  ${line}`),
      "}",
    ].join("\n");
  });
  const classes = templates.map((template) => template.name);
  const own = `import type { ${classes.join(", ")} } from "${specifierOf(outputFile, templates[0]?.file ?? outputFile)}";`;
  const text = checks.join("\n");
  const boxes = /\$(Some|Ok|Error)<|\$(Some|Right|Left|None)Case\b/.test(text) ? BOX_HELPERS : [];
  const helpers = [
    ...new Set(HELPERS.flatMap(([used, lines]) => (text.includes(used) ? lines : []))),
  ];
  return [
    "// Generated by tinker-types from the templates of this file. Do not edit: it is rewritten by",
    "// `npm run typecheck`.",
    ...(templates.length === 0 ? [] : [own]),
    ...imports,
    ...boxes,
    ...helpers,
    "",
    checks.join("\n\n"),
    "",
  ].join("\n");
}

/** The lines checking `nodes` in `scope`, with the names each node declares visible after it. */
function emitNodes(
  nodes: readonly CompiledNode[],
  scope: Scope,
  context: CheckContext,
): string[] {
  const lines: string[] = [];
  let visible = scope;
  for (const node of nodes) {
    const emitted = emitNode(node, visible, context);
    lines.push(...emitted.lines);
    visible = emitted.visible;
  }
  return lines;
}

/**
 * The declarations of names with their types. Each is cast, not annotated: a const annotated with
 * a union would be narrowed to its initializer.
 *
 * @param typed Each name, with its type.
 * @returns A declaration per name.
 */
function declarationsOf(typed: readonly (readonly [string, string])[]): string[] {
  return typed.map(([name, type]) => `const ${name} = null as never as ${type};`);
}

/**
 * A block of `lines`, indented.
 *
 * @param lines The lines of the block.
 * @returns The block, with its braces.
 */
function blockOf(lines: readonly string[]): string[] {
  return ["{", ...lines.map((line) => `  ${line}`), "}"];
}

function emitNode(
  node: CompiledNode,
  scope: Scope,
  context: CheckContext,
): { readonly lines: string[]; readonly visible: Scope } {
  switch (node.kind) {
    case "text":
      return {
        lines: node.interpolation.expressions
          .map((expression) => statement(expression, scope, context.fns)),
        visible: scope,
      };
    case "let": {
      const names = namesIn(node.pattern).declared;
      return {
        lines: letOf(node.pattern, names, expressionOf(node.expression, scope, context.fns)),
        visible: withNames(scope, names),
      };
    }
    case "match": {
      // Each case's names are typed from the subject, narrowed by the case's pattern.
      const subjectText = node.subject === undefined
        ? undefined
        : expressionOf(node.subject, scope, context.fns);
      const subject = subjectText === undefined ? [] : [`const $subject = ${subjectText};`];
      const type = node.subject === undefined ? "unknown" : "typeof $subject";
      const inner = [
        ...subject,
        // A `@with` reads a resource: anything else would match none of its blocks.
        ...(node.resource === true ? ["$withResource($subject);"] : []),
        ...(node.exhaustive === true && node.default === undefined ? exhaustiveOf(node.cases) : []),
      ];
      const resourceNames = node.resource === true ? RESOURCE_NAMES : [];
      // A case whose pattern tests the subject is checked where the test holds, so TypeScript
      // narrows the subject's references in its body, as it does in an `if`. With a single case
      // and a default, the default is the `else`, where the test does not hold.
      // A guard is the test of the body too, so it narrows the body as an `if` does. A guarded
      // case is never the `else` of the default: when its guard fails, the default runs.
      const cases = node.cases.map((current) => {
        const inCase = withNames(scope, [
          ...namesIn(current.pattern).declared,
          ...resourceNames.map(([name]) => name),
        ]);
        const content = blockOf(emitNodes(current.body, inCase, context));
        const guarded = current.guard === undefined
          ? content
          : [`if (${expressionOf(current.guard, inCase, context.fns)})`, ...content];
        const body = blockOf([
          ...declarationsOf(typesOf(current.pattern, type)),
          ...resourceNames.map(([, declaration]) => declaration),
          ...guarded,
        ]);
        const test = subjectText === undefined
          ? undefined
          : narrowingOf(current.pattern, subjectText);
        return { body, test, guarded: current.guard !== undefined };
      });
      const fallback = node.default === undefined
        ? []
        : blockOf(emitNodes(node.default, scope, context));
      const [only] = cases;
      if (
        cases.length === 1
        && only!.test !== undefined
        && !only!.guarded
        && node.default !== undefined
      ) {
        inner.push(`if (${only!.test})`, ...only!.body, "else", ...fallback);
      } else {
        for (const { body, test } of cases) {
          inner.push(...(test === undefined ? body : [`if (${test})`, ...body]));
        }
        inner.push(...fallback);
      }
      return { lines: blockOf(inner), visible: scope };
    }
    case "map": {
      const item = namesIn(node.item).declared;
      const inItem = withNames(scope, [...item, ...SPECIALS.map(([name]) => name)]);
      // The list must be an array, as at run time; each name the item binds is typed from it.
      const row = "(typeof $list)[number]";
      const specials = SPECIALS.map(([, declaration]) => declaration);
      const inner = [
        ...declarationsOf(typesOf(node.item, row)),
        ...specials,
        ...trackOf(node.track, row, inItem, context.fns),
        ...emitNodes(node.body, inItem, context),
      ];
      const lines = blockOf([
        `const $list = (${expressionOf(node.list, scope, context.fns)}) satisfies readonly unknown[];`,
        ...blockOf(inner),
      ]);
      return { lines, visible: scope };
    }
    case "declaration": {
      const visible = withNames(scope, [node.name]);
      const lines = [`const ${node.name}: any = undefined;`];
      const body = emitNodes(node.body, withNames(visible, node.names), context);
      // The owner's static member named after the template types the names; without one, the
      // names are typed from the outlets' contexts, or are `any`.
      const contexts = context.outlets.contexts.get(node.name);
      const fallback = (name: string) => contexts === undefined
        ? "any"
        : contexts.map((constant) => `(typeof ${constant})[${JSON.stringify(name)}]`)
            .join(" | ");
      lines.push(...blockOf([
        ...declarationsOf(node.names.map((name) => [
          name,
          `$Declared<typeof ${context.owner}, ${JSON.stringify(node.name)}, ${JSON.stringify(name)}, ${fallback(name)}>`,
        ] as const)),
        ...body,
      ]));
      return { lines, visible };
    }
    case "element": {
      const owned = ownedBy(node, context);
      const visible = withNames(scope, node.references.map((reference) => reference.name));
      const lines = declarationsOf(node.references.map((reference) =>
        [reference.name, referenceType(reference, node.name, owned)] as const));
      const bindings = [
        ...node.attributeBindings,
        ...node.classBindings,
        ...node.classObjects,
        ...node.styleBindings,
        ...node.inputBindings,
      ];
      const outlet = context.outlets.elements.get(node);
      const properties: ReadonlySet<unknown> = new Set(node.inputBindings
        .filter((binding) => isProperty(binding, owned)));
      for (const binding of bindings) {
        const read = expressionOf(binding.expression, visible, context.fns);
        const template = binding === contextOf(node) ? outletNameOf(node) : undefined;
        if (template !== undefined) {
          // The context is checked against the owner's declaration (any when it declares none).
          const declared = `$Context<typeof ${context.owner}, ${JSON.stringify(template)}>`;
          lines.push(`void (${read} satisfies ${declared});`);
        }
        if (outlet !== undefined && binding === contextOf(node)) {
          lines.push(`var ${outlet} = ${read};`);
        } else if (properties.has(binding)) {
          lines.push(...blockOf(propertyCheckOf(node, binding.name, read)));
        } else {
          // An input takes a value of its type, so the value is read as that type.
          const types = inputTypesOf(binding, owned);
          lines.push(...(types.length === 0
            ? [`void (${read});`]
            : types.flatMap((type) => blockOf([`const $input: ${type} = ${read};`]))));
        }
      }
      lines.push(...unboundInputsOf(node, owned));
      if (outlet !== undefined && contextOf(node) === undefined) {
        lines.push(`var ${outlet} = {};`);
      }
      // A two-way binding writes its signal: it must have `set` (its value is checked as an input).
      for (const binding of node.twoWayBindings) {
        lines.push(`void (${expressionOf(binding.expression, visible, context.fns)} satisfies $Writable);`);
      }
      for (const output of node.outputBindings) {
        lines.push(...blockOf([
          ...eventOf(output, owned, node.name),
          statement(output.handler.call, withNames(visible, ["$event"]), context.fns),
        ]));
      }
      lines.push(...blockOf(emitNodes(node.children, visible, context)));
      return { lines, visible };
    }
    case "slot":
      return { lines: [], visible: scope };
  }
}

/**
 * The lines declaring what a `@let` binds. A name is the value itself. A pattern's names are
 * typed from the value's type as a `@case`'s are, each with `undefined` when the pattern may not
 * match the type (what it leaves of the type, with `RestTypes`, is not `never`), as the run time
 * binds `undefined` then. The value is a constant named after the names, which are unique where
 * they are declared, as are the aliases of its rest.
 *
 * @param pattern The `@let`'s pattern.
 * @param names The names it binds.
 * @param value The value, as TypeScript.
 * @returns The lines.
 */
function letOf(pattern: Pattern, names: readonly string[], value: string): string[] {
  if (pattern.kind === "bind") {
    return [`const ${pattern.name} = ${value};`];
  }
  const constant = `$let_${names.join("_")}`;
  const rests = new RestTypes(`$R_${names.join("_")}_`);
  const left = rests.of(pattern, `typeof ${constant}`);
  return [
    `const ${constant} = ${value};`,
    ...declarationsOf(typesOf(pattern, `typeof ${constant}`)
      .map(([name, type]) => [name, `[${left}] extends [never] ? ${type} : ${type} | undefined`] as const)),
    ...rests.declarations(),
  ];
}

/**
 * The lines proving that a `@match` with no default matches every value of its subject's type:
 * what of the type each unguarded case leaves, in order, must be `never`. A guarded case may not
 * run, so it matches nothing here. A subject of type `any` is not checked.
 *
 * @param cases The match's cases.
 * @returns The lines, which read `$subject`.
 */
function exhaustiveOf(cases: readonly CompiledCase[]): string[] {
  const rests = new RestTypes();
  const unmatched = cases
    .filter((current) => current.guard === undefined)
    .reduce((type, current) => rests.of(current.pattern, type), "typeof $subject");
  return [
    `$exhaustive<0 extends 1 & typeof $subject ? never : ${unmatched}>();`,
    ...rests.declarations(),
  ];
}

/**
 * What of a type a pattern leaves unmatched, as TypeScript: a sound over-approximation, so a
 * value the pattern matches may remain, but no value it does not match is dropped. A pattern
 * that reads parts of a value (an object, a tuple, a `Maybe` or an `Either`) is checked on each
 * case of the type by a local type alias, `$R0<T>`, which distributes over the union. Its rest
 * is the case with one part replaced by what that part's pattern leaves, for each part: so a
 * union inside a field, or inside one item of a tuple, is split as the cases go.
 *
 * Builder pattern: `of` builds the type and gathers the aliases it needs; `declarations` gives
 * them.
 */
class RestTypes {
  private readonly aliases: string[] = [];

  /** @param prefix What the names of the aliases start with, unique in their scope. */
  constructor(private readonly prefix = "$R") {}

  /**
   * What of `type` `pattern` leaves unmatched.
   *
   * @param pattern The pattern.
   * @param type The type matched, as TypeScript.
   * @returns The type left, as TypeScript.
   */
  of(pattern: Pattern, type: string): string {
    // A relation, a range or a number literal takes its interval out of the type's numbers.
    const interval = intervalOf(pattern);
    if (interval !== undefined) {
      return `$NumberRest<${type}, ${JSON.stringify(interval)}>`;
    }
    switch (pattern.kind) {
      case "any":
      case "bind":
        return "never";
      case "value":
        return `Exclude<${type}, ${literalType(pattern.value)}>`;
      case "type":
        return pattern.type === "object"
          ? this.alias(type, `T extends ${NOT_OBJECTS} ? T : T extends object ? never : T`)
          : `Exclude<${type}, ${TYPE_SHAPES[pattern.type]!}>`;
      case "present":
        return this.alias(type, "T extends null | undefined ? T : unknown extends T ? null | undefined : never");
      case "truthy":
        return `$FalsyPart<${type}>`;
      case "falsy":
        return `$TruthyPart<${type}>`;
      case "not":
        // What the inner pattern may match is all `not` leaves.
        return narrowed(type, pattern.pattern);
      case "compare":
        // `!==` leaves the literal; a relation to a literal that is not a number, the type.
        return pattern.operator === "!==" ? `$Narrow<${type}, ${literalType(pattern.value)}>` : type;
      case "as":
        return this.of(pattern.pattern, type);
      case "alt":
        return pattern.options.reduce((rest, option) => this.of(option, rest), type);
      case "none":
        return `Exclude<${type}, $NoneCase>`;
      case "loading":
        return `Exclude<$ResourceCases<${type}>, { readonly [$resource]: "loading" }>`;
      case "empty":
        return `Exclude<$ResourceCases<${type}>, { readonly [$resource]: "empty" }>`;
      case "ready":
        // A ready resource kept to how it got its value covers nothing a type can name.
        return pattern.state !== undefined ? type : this.boxed(`$ResourceCases<${type}>`, "$Ready<infer R, infer V>", pattern.pattern, (rest) => `$Ready<R, ${rest}>`);
      case "failed":
        return this.boxed(`$ResourceCases<${type}>`, "$Failed<infer R, infer V>", pattern.pattern, (rest) => `$Failed<R, ${rest}>`);
      case "some":
        return this.boxed(type, "$SomeCase<infer V>", pattern.pattern, (rest) => `$SomeCase<${rest}>`);
      case "ok":
        return this.boxed(type, "$RightCase<infer V, infer E>", pattern.pattern, (rest) => `$RightCase<${rest}, E>`);
      case "error":
        return this.boxed(type, "$LeftCase<infer V>", pattern.pattern, (rest) => `$LeftCase<${rest}>`);
      case "object":
        return this.objectRest(type, pattern.fields);
      case "array":
        return this.arrayRest(type, pattern.items, pattern.rest !== undefined);
      default:
        // A regex matches part of a type no type can name, and so does a range with an exponent.
        return type;
    }
  }

  /** The local aliases the types built so far use. */
  declarations(): readonly string[] {
    return this.aliases;
  }

  /** A new alias of `body`, which reads one case of the type as `T`, applied to `type`. */
  private alias(type: string, body: string): string {
    const name = `${this.prefix}${this.aliases.length}`;
    this.aliases.push(`type ${name}<T> = T extends unknown ? (${body}) : never;`);
    return `${name}<${type}>`;
  }

  /** The rest of a `Some`, `Right` or `Left` pattern: the box with what its value leaves. */
  private boxed(
    type: string,
    box: string,
    inner: Pattern,
    rebox: (rest: string) => string,
  ): string {
    const rest = this.of(inner, "V");
    return this.alias(type, `T extends ${box} ? ${partOf(rest, rebox(rest))} : T`);
  }

  /**
   * The rest of an object pattern: a case that is a non-function object with every key read and
   * none of the absent keys, less what the fields match. A case where a key the pattern names is
   * optional is first split (with `$SplitKey`) into the case that has it and the case that does
   * not, so `{ a }` and `{ a: absent }` cover `{ a?: number }`.
   */
  private objectRest(type: string, fields: Extract<Pattern, { kind: "object" }>["fields"]): string {
    const read = fields.filter((field) => field.pattern.kind !== "absent");
    const absent = fields.filter((field) => field.pattern.kind === "absent")
      .map((field) => JSON.stringify(field.key));
    const keys = read.map((field) => JSON.stringify(field.key))
      .join(" | ");
    const rest = this.partsRest(read.map((field) => [field.key, field.pattern] as const));
    const withAbsent = absent.length === 0 ? rest : `[${absent.join(" | ")} & keyof T] extends [never] ? ${rest} : T`;
    const withKeys = keys === "" ? withAbsent : `[${keys}] extends [keyof T] ? ${withAbsent} : T`;
    const split = fields.reduce((current, field) => `$SplitKey<${current}, ${JSON.stringify(field.key)}>`, type);
    return this.alias(split, `T extends ${NOT_OBJECTS} ? T : T extends object ? ${withKeys} : T`);
  }

  /**
   * The rest of an array pattern: an array of a length the pattern takes, less what its items
   * match. An array of any length is first unrolled (with `$Unroll`) into the tuples of each
   * length up to the pattern's, and the longer ones, so that each length is a case of its own.
   */
  private arrayRest(type: string, items: readonly Pattern[], rest: boolean): string {
    const shape = `readonly [${[...items.map(() => "unknown"), ...(rest ? ["...unknown[]"] : [])].join(", ")}]`;
    const parts = this.partsRest(items.map((item, index) => [String(index), item] as const));
    const depth = `[${Array.from({ length: items.length + 1 }, () => "unknown")
      .join(", ")}]`;
    const tuples = this.alias(`$Unroll<T, ${depth}>`, `T extends ${shape} ? ${parts} : T`);
    return this.alias(type, `T extends readonly unknown[] ? ${tuples} : T`);
  }

  /**
   * What a case `T` leaves when each of its parts must match: for each part, `T` with that part
   * replaced by what its pattern leaves of it, when that is not `never`.
   */
  private partsRest(parts: readonly (readonly [string, Pattern])[]): string {
    const options = parts.map(([key, pattern]) => {
      const rest = this.of(pattern, `$Field<T, ${JSON.stringify(key)}>`);
      return partOf(rest, `{ [P in keyof T]: P extends ${JSON.stringify(key)} ? ${rest} : T[P] }`);
    });
    return options.length === 0 ? "never" : options.join(" | ");
  }
}

/** The type of a literal a pattern compares with. */
function literalType(value: string | number | boolean | null | undefined): string {
  return value === undefined ? "undefined" : JSON.stringify(value);
}

/** `whole`, unless `rest` is `never`: then nothing is left. */
function partOf(rest: string, whole: string): string {
  return `([${rest}] extends [never] ? never : ${whole})`;
}

/**
 * What `typeof` does not call an object, though a type may be one: a function, and a branded
 * primitive (`string & $Truthy`, `$Numbers<S>`), whose brand is an object type.
 */
const NOT_OBJECTS = "((...args: never[]) => unknown) | string | number | bigint | boolean | symbol";

/** The falsy values a type can name. */
const FALSY = "false | null | undefined | 0 | \"\" | 0n";

/**
 * The test a case's pattern makes of the subject, which TypeScript narrows on, as the run time
 * tests it: truthiness, falsiness, and presence. Undefined for a pattern that narrows nothing.
 *
 * @param pattern The case's pattern.
 * @param subject The subject, as an expression.
 * @returns The test, as TypeScript, or undefined.
 */
function narrowingOf(pattern: Pattern, subject: string): string | undefined {
  switch (pattern.kind) {
    case "truthy":
      return `(${subject})`;
    case "falsy":
      return `!(${subject})`;
    case "present":
      return `(${subject}) !== undefined && (${subject}) !== null`;
    default:
      return undefined;
  }
}

/**
 * The names `pattern` binds, each with the TypeScript type of what it binds when it matches a
 * value of type `type`. A name, `as`, object and array patterns read their part of the type, so a
 * field the type does not have, or an index past a tuple's end, is a type error, as the run time
 * would throw. `some`, `ok` and `error` read the value of a `Some`, a `Right` or a `Left` among
 * the type's cases (the helpers of `BOX_HELPERS`). A name of an alternative is the union of what
 * each option binds it to. A regex group is a string, or undefined when the group did not take
 * part. The other patterns bind nothing.
 */
function typesOf(pattern: Pattern, type: string): (readonly [string, string])[] {
  switch (pattern.kind) {
    case "bind":
      return [[pattern.name, type]];
    case "as":
      return [...typesOf(pattern.pattern, type), [pattern.name, narrowed(type, pattern.pattern)]];
    case "object": {
      const object = withKeys(narrowed(type, pattern), pattern.fields);
      return pattern.fields.flatMap((field) =>
        typesOf(field.pattern, `(${object})[${JSON.stringify(field.key)}]`));
    }
    case "array": {
      const array = narrowed(type, pattern);
      return [
        ...pattern.items.flatMap((item, index) => typesOf(item, `(${array})[${index}]`)),
        ...(pattern.rest === undefined ? [] : [[pattern.rest, `(${array})[number][]`] as const]),
      ];
    }
    case "regex":
      return pattern.names.map((name) => [name, "string | undefined"] as const);
    case "some":
      return typesOf(pattern.pattern, `$Some<${type}>`);
    case "ok":
      return typesOf(pattern.pattern, `$Ok<${type}>`);
    case "error":
      return typesOf(pattern.pattern, `$Error<${type}>`);
    case "ready":
      return typesOf(pattern.pattern, `$ReadyValue<${type}>`);
    case "failed":
      return typesOf(pattern.pattern, `$FailedError<${type}>`);
    case "alt":
      return unionOf(
        namesIn(pattern).declared,
        pattern.options.map((option) => typesOf(option, type)),
      );
    default:
      return [];
  }
}

/**
 * `type`, narrowed to what `pattern` matches (with the `$Narrow` helper), or `type` itself when the
 * pattern does not constrain it.
 *
 * @param type The type of the value matched.
 * @param pattern The pattern it is matched with.
 * @returns The type of the values that match.
 */
function narrowed(type: string, pattern: Pattern): string {
  const shape = shapeOf(pattern);
  return shape === undefined ? type : `$Narrow<${type}, ${shape}>`;
}

/**
 * `type`, kept to the cases that have every key an object pattern reads and none of its `absent`
 * keys, as the run time tests them (with the `$Keys` helper).
 *
 * @param type The type of the object matched.
 * @param fields The fields of the object pattern.
 * @returns The type of the cases that can match.
 */
function withKeys(type: string, fields: Extract<Pattern, { kind: "object" }>["fields"]): string {
  const keysOf = (absent: boolean) => fields
    .filter((field) => (field.pattern.kind === "absent") === absent)
    .map((field) => JSON.stringify(field.key));
  const present = keysOf(false);
  const absent = keysOf(true);
  if (present.length + absent.length === 0) {
    return type;
  }
  const union = (keys: readonly string[]) => keys.length === 0 ? "never" : keys.join(" | ");
  return `$Keys<${type}, ${union(present)}, ${union(absent)}>`;
}

/** What a `typeof` test names, as a TypeScript type. */
const TYPE_SHAPES: Readonly<Record<string, string>> = {
  string: "string",
  number: "number",
  boolean: "boolean",
  object: "object",
  function: "(...args: never[]) => unknown",
};

/**
 * A type every value `pattern` matches is assignable to, or undefined when the pattern constrains
 * nothing a type can say. A literal is its literal type, a `typeof` test its type, `present` and
 * `truthy` a value that is not null or undefined, an object pattern an object with its constrained
 * fields, an array pattern a tuple. A `Maybe` or `Either` case is read by the `$Some`, `$Ok` and
 * `$Error` helpers instead, which keep only the cases that match.
 *
 * @param pattern The pattern.
 * @returns The type, as TypeScript.
 */
function shapeOf(pattern: Pattern): string | undefined {
  switch (pattern.kind) {
    case "value":
      return pattern.value === undefined ? "undefined" : JSON.stringify(pattern.value);
    case "type":
      return TYPE_SHAPES[pattern.type];
    case "present":
    case "truthy":
      return "{}";
    case "range":
      return "number";
    case "regex":
      return "string";
    case "as":
      return shapeOf(pattern.pattern);
    case "object": {
      const fields = pattern.fields.flatMap((field) => {
        const shape = shapeOf(field.pattern);
        return shape === undefined ? [] : [`${JSON.stringify(field.key)}: ${shape}`];
      });
      return fields.length === 0 ? "object" : `{ ${fields.join("; ")} }`;
    }
    case "array": {
      const items = pattern.items.map((item) => shapeOf(item) ?? "unknown");
      return `readonly [${[...items, ...(pattern.rest === undefined ? [] : ["...unknown[]"])].join(", ")}]`;
    }
    case "alt": {
      const options = pattern.options.map(shapeOf);
      return options.every((option) => option !== undefined) ? options.join(" | ") : undefined;
    }
    default:
      return undefined;
  }
}

/**
 * The names an alternative binds, each typed as the union of its types in the options. Every
 * option binds the same names.
 *
 * @param names The names the alternative binds.
 * @param options The names and types each option binds.
 * @returns Each name, with the union of its types.
 */
function unionOf(
  names: readonly string[],
  options: readonly (readonly (readonly [string, string])[])[],
): (readonly [string, string])[] {
  return names.map((name) => [
    name,
    options.map((option) => `(${option.find(([other]) => other === name)![1]})`)
      .join(" | "),
  ] as const);
}

/**
 * What a check file declares for a reference to an element, and for a handler: the element type of
 * a tag (`HTMLElement` for one the DOM does not type), the event of a DOM event name, the value an
 * output or a model emits, and the first of two types that is not `never`.
 */
const ELEMENT_HELPER = "type $Element<N> = N extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[N] : N extends keyof SVGElementTagNameMap ? SVGElementTagNameMap[N] : HTMLElement;";
const DOM_EVENT_HELPER = "type $DomEvent<N> = N extends keyof HTMLElementEventMap ? HTMLElementEventMap[N] : Event;";
const OR_HELPER = "type $Or<A, B> = [A] extends [never] ? B : A;";
const KNOWN_EVENT_HELPER = "type $KnownEvent<E extends string, N extends string> = E extends keyof HTMLElementEventMap ? E : `<${N}> has no output '${E}', and '${E}' is not a DOM event`;";

/**
 * What a check file declares for a DOM property binding: the type of the property of a tag the
 * DOM types, found as the run time finds it (ignoring case), and `any` for another tag (a custom
 * element); and the trusted values the sanitizer takes for any property.
 */
const PROPERTY_HELPERS: readonly string[] = [
  "type $PropertyOf<E, P extends string> = { [K in keyof E & string]: Lowercase<K> extends Lowercase<P> ? E[K] : never }[keyof E & string];",
  "type $Property<N, P extends string, F> = N extends keyof HTMLElementTagNameMap ? $PropertyOf<HTMLElementTagNameMap[N], P> : N extends keyof SVGElementTagNameMap ? $PropertyOf<SVGElementTagNameMap[N], P> : F;",
  "type $Known<T, P extends string, N extends string> = [T] extends [never] ? `<${N}> has no input or property '${P}'` : P;",
  "type $OrAny<T> = [T] extends [never] ? any : T;",
  "import type { TrustedHtml as $TrustedHtml, TrustedStyle as $TrustedStyle, TrustedUrl as $TrustedUrl } from \"@tinker/core\";",
  "type $Trusted = $TrustedHtml | $TrustedStyle | $TrustedUrl;",
];
const OUTPUT_HELPERS: readonly string[] = [
  "import type { ModelSignal as $ModelSignal, Output as $Output } from \"@tinker/core\";",
  "declare function $emitted<V>(output: V): V extends $Output<infer T> ? T : never;",
  "declare function $changed<V>(model: V): V extends $ModelSignal<infer T> ? T : never;",
];

/**
 * What a check file declares when a pattern narrows a type: the cases of `S` that can match the
 * shape `P`. A case that is a `P` is kept; any other is intersected with `P`, which leaves the part
 * that can match (`string` and `"a"` give `"a"`) and is `never` when nothing can (`number` and
 * `"a"`, or objects whose literal fields differ).
 */
const NARROW_HELPER = "type $Narrow<S, P> = S extends P ? S : S & P;";

/**
 * What a check file declares when an object pattern reads keys: the cases of `S` that have every
 * key of `K` and none of `A`. When no case has them, `S` itself, so that reading a key none of its
 * cases has is a type error rather than `never`.
 */
const KEYS_HELPERS: readonly string[] = [
  "type $KeyCases<S, K, A> = S extends unknown ? ([K] extends [keyof S] ? ([A & keyof S] extends [never] ? S : never) : never) : never;",
  "type $Keys<S, K, A> = [$KeyCases<S, K, A>] extends [never] ? S : $KeyCases<S, K, A>;",
];

/**
 * What a check file declares when its patterns read a `Maybe` or an `Either`: the value of the
 * `Some`, `Right` and `Left` cases of a type, which the type check infers from the classes of
 * `@tinker/functional`. A type with no such case gives `never`.
 */
const BOX_HELPERS: readonly string[] = [
  "import type { Left as $LeftCase, None as $NoneCase, Right as $RightCase, Some as $SomeCase } from \"@tinker/functional\";",
  "type $Some<T> = T extends $SomeCase<infer V> ? V : never;",
  "type $Ok<T> = T extends $RightCase<infer V, unknown> ? V : never;",
  "type $Error<T> = T extends $LeftCase<infer E> ? E : never;",
];

/**
 * The lines checking a `@map`'s `track`: its expression, read in the row's scope, or each field it
 * names, read on the item, which must have it.
 */
function trackOf(
  track: Track,
  row: string,
  scope: Scope,
  fns: ReadonlySet<string>,
): string[] {
  if (track === undefined) {
    return [];
  }
  if (track.kind === "value") {
    return [statement(track.expression, scope, fns)];
  }
  return track.names.map((name) => `void (null as never as ${row})[${JSON.stringify(name)}];`);
}

/**
 * The directives and the component on an element, each typed, or undefined when the check cannot
 * type it (its class is not exported).
 *
 * @param node The element.
 * @param context What the check knows of the component's imports.
 * @returns One entry per directive, then the component.
 */
function ownedBy(node: ElementNode, context: CheckContext): (TypedDirective | undefined)[] {
  const types = [
    ...node.directives,
    ...match(node.component, { Some: (component) => [component], None: () => [] }),
  ];
  return types.map((type) => context.directives.get(type.name));
}

/**
 * The type of a template reference: `#name` is the element, `##name` the component, and
 * `#name="exportAs"` the directive or component with that exportAs. When a directive or the
 * component on the element is not typed, a reference to one of them is `any`.
 *
 * @param reference The reference.
 * @param tag The element's name.
 * @param owned The directives and component on the element.
 * @returns The type, as TypeScript.
 */
function referenceType(
  reference: ElementNode["references"][number],
  tag: string,
  owned: readonly (TypedDirective | undefined)[],
): string {
  const { target } = reference;
  if (target.kind === "element") {
    return `$Element<${JSON.stringify(tag)}>`;
  }
  if (owned.includes(undefined)) {
    return "any";
  }
  // The compiler refuses a reference with no target: `##name` needs a component (the last of
  // `owned`), and `#name="exportAs"` a directive or component with that exportAs.
  const typed = owned as readonly TypedDirective[];
  const found = target.kind === "component"
    ? typed.at(-1)!
    : typed.find((directive) => directive.info.exportAs === target.exportAs)!;
  return `typeof ${found.instance}`;
}

/**
 * The declaration of `$event` in a handler, after the outputs it reads. The outputs of that name of
 * the element's directives and component (or of the one `(owner.name)` names) give their values;
 * with none, the DOM event of that name gives its event (`Event` for one the DOM does not type).
 * When a directive or the component on the element is not typed, or one whose base classes could
 * not be read has no member of that name (it may inherit the output), `$event` is `any`.
 *
 * @param output The event binding.
 * @param owned The directives and component on the element.
 * @returns The lines declaring `$event`.
 */
function eventOf(
  output: ElementNode["outputBindings"][number],
  owned: readonly (TypedDirective | undefined)[],
  tag: string,
): string[] {
  if (owned.includes(undefined)) {
    return ["const $event: any = undefined;"];
  }
  const { name, owner, domFallback } = output;
  const candidates = (owned as readonly TypedDirective[]).filter((directive) =>
    owner === undefined || [owner, `[${owner}]`].includes(directive.info.selector));
  const lower = name.toLowerCase();
  // Each output is read as a value, so a private one reads as it does at run time.
  const readsOf = ({ info, instance }: TypedDirective) => info.members.flatMap((member) => {
    const read = `${instance}[${JSON.stringify(member)}]`;
    if (member.toLowerCase() === lower) {
      return [`$emitted(${read})`];
    }
    return `${member}Change`.toLowerCase() === lower ? [`$changed(${read})`] : [];
  });
  // A directive whose members are not all known may inherit an output of that name.
  const mayInherit = (candidate: TypedDirective) =>
    !candidate.info.allMembers && readsOf(candidate).length === 0;
  if (candidates.some(mayInherit)) {
    return ["const $event: any = undefined;"];
  }
  const reads = candidates.flatMap(readsOf);
  let dom = "never";
  if (owner === undefined) {
    dom = `$DomEvent<${JSON.stringify(name)}>`;
  } else if (domFallback !== undefined) {
    dom = `$DomEvent<${JSON.stringify(domFallback.event)}>`;
  }
  const values = reads.map((_read, index) => `typeof $output_${index}`);
  // On an element with directives or a component, a name that is none of their outputs must be a
  // DOM event: a misspelt output would otherwise never run. A bare element may get custom events.
  const known = owner === undefined && reads.length === 0 && owned.length > 0
    ? [`const $known: $KnownEvent<${JSON.stringify(name)}, ${JSON.stringify(tag)}> = ${JSON.stringify(name)};`]
    : [];
  return [
    ...known,
    ...reads.map((read, index) => `const $output_${index} = ${read};`),
    `const $event = null as never as ${values.length === 0 ? dom : `$Or<${values.join(" | ")}, ${dom}>`};`,
  ];
}

/**
 * The lines checking a DOM property binding: that the element has the property, and that the value
 * fits it. A tag the DOM types gives its element's properties; a component's host element, a
 * custom element, those of `HTMLElement`; another custom element (one Tinker does not render) any.
 *
 * @param node The element.
 * @param name The binding's name.
 * @param read The value, as TypeScript.
 * @returns The lines, for a block.
 */
function propertyCheckOf(node: ElementNode, name: string, read: string): string[] {
  const fallback = isSome(node.component) ? `$PropertyOf<HTMLElement, ${JSON.stringify(name)}>` : "any";
  const type = `$Property<${JSON.stringify(node.name)}, ${JSON.stringify(name)}, ${fallback}>`;
  return [
    `const $name: $Known<${type}, ${JSON.stringify(name)}, ${JSON.stringify(node.name)}> = ${JSON.stringify(name)};`,
    `const $property: $OrAny<${type}> | $Trusted = ${read};`,
  ];
}

/**
 * The lines that fail for each required input of the element's typed directives and component
 * that nothing on the element binds: an input binding (with no owner, or that one's; a two-way
 * binding is one too), or a plain attribute, of the input's name as the run time finds it
 * (ignoring case).
 *
 * @param node The element.
 * @param owned The directives and component on the element.
 * @returns A block per required input left unbound.
 */
function unboundInputsOf(
  node: ElementNode,
  owned: readonly (TypedDirective | undefined)[],
): string[] {
  const named = (owner: string | undefined, selector: string) =>
    owner === undefined || [owner, `[${owner}]`].includes(selector);
  return owned.flatMap((directive) => (directive === undefined
    ? []
    : directive.info.requiredInputs
        .filter((input) => {
          const lower = input.toLowerCase();
          const same = (name: string) => name.toLowerCase() === lower;
          return !node.inputBindings.some((binding) =>
            same(binding.name) && named(binding.owner, directive.info.selector))
          && !node.attributes.some((attribute) => same(attribute.name));
        })
        .map((input) => {
          const message = `<${node.name}>: the required input '${input}' of ${directive.info.className} is not bound`;
          return blockOf([`const $required: ${JSON.stringify(message)} = "unbound";`]);
        })
        .flat()));
}

/**
 * Whether an input binding sets a DOM property: it names no owner, and no directive or component
 * on the element has an input of that name (as a member, or by the name its options give). When
 * one of them is not typed, or does not have all its members known, it may have one: not checked.
 *
 * @param binding The input binding.
 * @param owned The directives and component on the element.
 * @returns Whether it is checked as a DOM property.
 */
function isProperty(
  binding: ElementNode["inputBindings"][number],
  owned: readonly (TypedDirective | undefined)[],
): boolean {
  const lower = binding.name.toLowerCase();
  return binding.owner === undefined && owned.every((directive) => directive !== undefined
    && directive.info.allMembers
    && ![...directive.info.members, ...Object.keys(directive.info.inputs)]
      .some((name) => name.toLowerCase() === lower));
}

/**
 * The types an input binding must fit: the value of each input of an owned directive or component
 * with the binding's name (and the binding's owner, when it names one). None when one of them is
 * not typed, since it may have such an input.
 *
 * @param binding The input binding.
 * @param owned The directives and component on the element.
 * @returns The types, as TypeScript.
 */
function inputTypesOf(
  binding: ElementNode["inputBindings"][number],
  owned: readonly (TypedDirective | undefined)[],
): string[] {
  if (owned.includes(undefined)) {
    return [];
  }
  const lower = binding.name.toLowerCase();
  return (owned as readonly TypedDirective[])
    .filter((directive) => binding.owner === undefined
      || [binding.owner, `[${binding.owner}]`].includes(directive.info.selector))
    .flatMap(({ info, instance }) => Object.entries(info.inputs)
      .filter(([template]) => template.toLowerCase() === lower)
      .map(([, property]) => `$InputValue<(typeof ${instance})[${JSON.stringify(property)}]>`));
}

/**
 * The `[context]` binding of an outlet's element, if it has one.
 *
 * @param node The element.
 * @returns Its input binding `context`.
 */
function contextOf(node: ElementNode): ElementNode["inputBindings"][number] | undefined {
  return node.inputBindings.find((binding) => binding.name === "context");
}

/**
 * The template an outlet element renders, when its `[outlet]` names a template of the component.
 *
 * @param node The element.
 * @returns The template's name, or `undefined` when the element has no such `[outlet]`.
 */
function outletNameOf(node: ElementNode): string | undefined {
  const read = node.inputBindings.find((binding) => binding.name === "outlet")?.expression;
  return read?.kind === "property" && read.receiver.kind === "component" ? read.name : undefined;
}

/**
 * The templates of `nodes` whose `let-` names are typed from the outlets that render them: those
 * read only as an outlet's template (`[outlet]="row"`), and not queried by the component's code.
 * A template read anywhere else may be rendered with any context, and its names stay `any`.
 *
 * @param nodes The template's nodes.
 * @param queried The template names the component's code queries, or `"any"`.
 * @returns The constants of the outlets' contexts, by template and by element.
 */
function outletsOf(nodes: readonly CompiledNode[], queried: readonly string[] | "any"): Outlets {
  const uses = new Map<string, ElementNode[]>();
  const escaped = new Set<string>();
  // `inside` is the templates around the value: an outlet of a template in its own body (a tree)
  // would type its context from itself, so that template is left untyped.
  const visit = (value: unknown, inside: ReadonlySet<string>): void => {
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, inside));
      return;
    }
    if (typeof value !== "object" || value === null) {
      return;
    }
    const item = value as Record<string, unknown>;
    if (item.kind === "property" && (item.receiver as { kind?: unknown }).kind === "component") {
      escaped.add(item.name as string);
    }
    const within = item.kind === "declaration" ? new Set([...inside, item.name as string]) : inside;
    // A reference's target (`{ kind: "element" }`) is not an element: an element has bindings.
    const isElement = item.kind === "element" && Array.isArray(item.inputBindings);
    if (isElement) {
      const element = value as ElementNode;
      for (const binding of element.inputBindings) {
        const read = binding.expression;
        const isOutlet = binding.name === "outlet" && read.kind === "property"
          && read.receiver.kind === "component" && !inside.has(read.name);
        if (isOutlet) {
          uses.set(read.name, [...(uses.get(read.name) ?? []), element]);
        } else {
          visit(binding, inside);
        }
      }
    }
    Object.entries(item)
      .filter(([key]) => !isElement || key !== "inputBindings")
      .forEach(([, child]) => visit(child, within));
  };
  visit(nodes, new Set());
  const declared = new Set(declarationsIn(nodes));
  const contexts = new Map<string, string[]>();
  const elements = new Map<ElementNode, string>();
  for (const [name, outlets] of uses) {
    if (!declared.has(name) || escaped.has(name) || queried === "any" || queried.includes(name)) {
      continue;
    }
    contexts.set(name, outlets.map((outlet) => {
      const constant = `$context_${elements.size}`;
      elements.set(outlet, constant);
      return constant;
    }));
  }
  return { contexts, elements };
}

/**
 * The names of the templates `nodes` declare (`<template #name>`), wherever they are.
 *
 * @param nodes The template's nodes.
 * @returns The names.
 */
function declarationsIn(nodes: unknown): string[] {
  if (Array.isArray(nodes)) {
    return nodes.flatMap(declarationsIn);
  }
  if (typeof nodes !== "object" || nodes === null) {
    return [];
  }
  const item = nodes as Record<string, unknown>;
  const own = item.kind === "declaration" ? [item.name as string] : [];
  return [...own, ...Object.values(item)
    .flatMap(declarationsIn)];
}

/** The `$`-specials of a `@map` and their types, each declared at the top of the item's block. */
const SPECIALS: readonly (readonly [string, string])[] = [
  ["$index", "const $index: number = 0;"],
  ["$first", "const $first: boolean = false;"],
  ["$last", "const $last: boolean = false;"],
  ["$even", "const $even: boolean = false;"],
  ["$odd", "const $odd: boolean = false;"],
  ["$count", "const $count: number = 0;"],
];

/** The names every block of a `@with` reads, and their types: the resource's value and error. */
const RESOURCE_NAMES: readonly (readonly [string, string])[] = [
  ["$value", "const $value = undefined as unknown as $ReadyValue<typeof $subject>;"],
  ["$error", "const $error = undefined as unknown as $FailedError<typeof $subject> | undefined;"],
];

/** `scope` with `names` added. */
function withNames(scope: Scope, names: readonly string[]): Scope {
  return new Set([...scope, ...names]);
}

/** An expression as a statement, so that it is checked and its value is discarded. */
function statement(expression: Expression, scope: Scope, fns: ReadonlySet<string>): string {
  return `void (${expressionOf(expression, scope, fns)});`;
}

/**
 * The TypeScript of an expression. A bare name is a local when the scope declares it, a template
 * function when the component imports one, and else a member of the component.
 */
function expressionOf(expression: Expression, scope: Scope, fns: ReadonlySet<string>): string {
  switch (expression.kind) {
    case "literal":
      return expression.value === undefined ? "undefined" : JSON.stringify(expression.value);
    case "component":
      return "$c";
    case "property": {
      if (expression.receiver.kind !== "component") {
        const receiver = expressionOf(expression.receiver, scope, fns);
        return `(${receiver})${expression.optional === true ? "?." : ""}[${JSON.stringify(expression.name)}]`;
      }
      if (scope.has(expression.name)) {
        return expression.name;
      }
      if (fns.has(expression.name)) {
        return `((...args: any[]) => $fn_${expression.name}.call(...args))`;
      }
      return `$c[${JSON.stringify(expression.name)}]`;
    }
    case "call":
      return callOf(expression, scope, fns);
    case "binary":
      return `(${expressionOf(expression.left, scope, fns)} ${expression.operator} ${expressionOf(expression.right, scope, fns)})`;
    case "conditional":
      return `((${expressionOf(expression.test, scope, fns)}) ? (${expressionOf(expression.then, scope, fns)}) : (${expressionOf(expression.otherwise, scope, fns)}))`;
    case "not":
      return `!(${expressionOf(expression.operand, scope, fns)})`;
    case "negate":
      return `-(${expressionOf(expression.operand, scope, fns)})`;
    case "object":
      return `({ ${expression.fields.map((field) => `${JSON.stringify(field.key)}: ${expressionOf(field.value, scope, fns)}`)
        .join(", ")} })`;
    case "array":
      return `[${expression.items.map((item) => expressionOf(item, scope, fns))
        .join(", ")}]`;
  }
}

/**
 * A call. A template function is called through its class instance; `$flow` is the built-in, typed
 * loosely; anything else is called as written, so `this` is the receiver as at run time.
 */
function callOf(
  expression: Extract<Expression, { kind: "call" }>,
  scope: Scope,
  fns: ReadonlySet<string>,
): string {
  const args = expression.args.map((arg) => expressionOf(arg, scope, fns))
    .join(", ");
  const callee = expression.callee;
  if (callee.kind === "property" && callee.receiver.kind === "component" && !scope.has(callee.name)) {
    if (fns.has(callee.name)) {
      return `$fn_${callee.name}.call(${args})`;
    }
    if (callee.name === "$flow") {
      return `$flow(${args})`;
    }
  }
  return `(${expressionOf(callee, scope, fns)})(${args})`;
}

/** What a check file declares for an input binding: the type an input takes, from the core. */
const INPUT_VALUE_HELPER = "import type { InputValue as $InputValue } from \"@tinker/core\";";

/** What a check file declares for a two-way binding: a signal it can write. */
const WRITABLE_HELPER = "type $Writable = { (): unknown; set(value: never): void };";

/** The type of a template's context: the owner's static member named after the template. */
const CONTEXT_HELPER = "type $Context<C, K> = K extends keyof C ? C[K] : any;";

/** The type of a `let-` name: its type in the owner's static member `K`, or `F` if none. */
const DECLARED_HELPER: readonly string[] = [
  "type $Declared<C, K, N extends PropertyKey, F> =",
  "  K extends keyof C",
  "    ? C[K] extends { readonly [P in N]: infer V } ? V : F",
  "    : F;",
];

/**
 * What a check file declares when it proves a `@match` exhaustive: a part of a case, the falsy
 * part of a type and its truthy part, a case split on an optional key, an array unrolled into the
 * tuples of its first lengths (`C` counts them: `string[]` with two is `[] | [string] | [string,
 * string, ...string[]]`), and the call whose type argument must be `never`. The falsy part of
 * `string` is `""`, of `number` `0`, and of `unknown` every falsy value; a literal that is truthy
 * has none. A type cannot name the truthy part of `string`, `number`, `bigint` or `unknown`, so it
 * is branded `$Truthy` (`string & $Truthy` is a non-empty string), which has no falsy part; the
 * falsy part of a set of numbers (`number-sets.ts`) may be `0`. A case
 * split on key `K` is the case with `K` required, and the case without it.
 */
const EXHAUSTIVE_HELPERS: readonly string[] = [
  "type $Field<T, K> = K extends keyof T ? T[K] : never;",
  `type $FalsyPart<T> = T extends ${FALSY} ? T : T extends $Numbers<string> ? 0 : T extends true | symbol | object ? never`
  + " : T extends string ? (string extends T ? \"\" : never) : T extends number ? (number extends T ? 0 : never)"
  + ` : T extends bigint ? (bigint extends T ? 0n : never) : unknown extends T ? ${FALSY} : T;`,
  `type $TruthyPart<T> = T extends ${FALSY} ? never : T extends string ? (string extends T ? string & $Truthy : T)`
  + " : T extends number ? (number extends T ? number & $Truthy : T) : T extends bigint ? (bigint extends T ? bigint & $Truthy : T)"
  + " : unknown extends T ? $Truthy : T;",
  "declare const $truthy: unique symbol;",
  "type $Truthy = { readonly [$truthy]: true };",
  "type $OptionalKeys<T> = { [P in keyof T]-?: {} extends Pick<T, P> ? P : never }[keyof T];",
  "type $SplitKey<T, K> = T extends unknown ? (K extends $OptionalKeys<T>"
  + " ? { [P in keyof T as P extends K ? never : P]: T[P] }"
  + " | ({ [P in keyof T as P extends K ? never : P]: T[P] } & { [P in K & keyof T]: T[P] })"
  + " : T) : never;",
  "type $Unroll<T, C> = T extends readonly unknown[] ? (number extends T[\"length\"] ? (C extends readonly [unknown, ...infer D]"
  + " ? (T extends readonly [infer H, ...infer R] ? [H, ...$Unroll<R, D>] : [] | [T[number], ...$Unroll<T, D>]) : T) : T) : T;",
  "declare function $exhaustive<Unmatched extends never>(): void;",
  ...NUMBER_HELPERS,
];

/**
 * What a check file declares when its patterns read a resource: the value and the error of a
 * `Resource` type, which `ready(v)` and `failed(e)` bind, and a resource as the union of its four
 * cases, which the exhaustiveness check takes the matched cases out of. A type that is no
 * resource is kept as it is. Each case is the resource type itself, marked by symbol keys no
 * pattern can name, so any other pattern sees in a case what it sees at run time: the resource
 * with its signals. (`{ error: absent }` covers no case, as it matches no resource.)
 */
const RESOURCE_HELPERS: readonly string[] = [
  "import type { Resource as $ResourceType } from \"@tinker/core\";",
  "type $ReadyValue<T> = T extends $ResourceType<infer V, unknown> ? V : never;",
  "declare function $withResource(subject: $ResourceType<unknown, unknown>): void;",
  "type $FailedError<T> = T extends $ResourceType<unknown, infer E> ? E : never;",
  "declare const $resource: unique symbol;",
  "declare const $payload: unique symbol;",
  "type $Loading<R> = R & { readonly [$resource]: \"loading\" };",
  "type $Empty<R> = R & { readonly [$resource]: \"empty\" };",
  "type $Failed<R, E> = R & { readonly [$resource]: \"failed\"; readonly [$payload]: E };",
  "type $Ready<R, V> = R & { readonly [$resource]: \"ready\"; readonly [$payload]: V };",
  // A case already split is kept: it is a resource still, and splitting it again would nest.
  "type $ResourceCases<T> = T extends { readonly [$resource]: unknown } ? T"
  + " : T extends $ResourceType<infer V, infer E> ? $Loading<T> | $Failed<T, E> | $Empty<T> | $Ready<T, V> : T;",
];

/** Each helper a check file declares, with what in the checks shows that they use it. */
const HELPERS: readonly (readonly [string, readonly string[]])[] = [
  ["satisfies $Writable", [WRITABLE_HELPER]],
  ["$Narrow<", [NARROW_HELPER]],
  ["$Keys<", KEYS_HELPERS],
  ...["$ReadyValue<", "$FailedError<", "$ResourceCases<", "$withResource("].map((used) => [used, RESOURCE_HELPERS] as const),
  // A `@let`'s pattern reads them without `$exhaustive`; the lines are declared once.
  ...["$exhaustive<", "$Field<", "$SplitKey<", "$FalsyPart<", "$TruthyPart<", "$Unroll<", "$NumberRest<"]
    .map((used) => [used, EXHAUSTIVE_HELPERS] as const),
  ["$Element<", [ELEMENT_HELPER]],
  ["$DomEvent<", [DOM_EVENT_HELPER]],
  ["$Or<", [OR_HELPER]],
  ["$KnownEvent<", [KNOWN_EVENT_HELPER]],
  ["$Property<", PROPERTY_HELPERS],
  ["$InputValue<", [INPUT_VALUE_HELPER]],
  ["$Context<", [CONTEXT_HELPER]],
  ["$Declared<", DECLARED_HELPER],
  ["$emitted(", OUTPUT_HELPERS.slice(0, 2)],
  ["$changed(", [OUTPUT_HELPERS[0]!, OUTPUT_HELPERS[2]!]],
];
