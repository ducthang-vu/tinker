// ICU messages in marked text: `select` and `plural`, in the standard syntax (ICU MessageFormat).
//
//   {gender, select, female {She replied} other {They replied}}
//   {count(), plural, =0 {No items} one {# item} other {# items}}
//
// A message is read as its parts (text and `{{ }}` placeholders), and the ICU syntax is in the
// text. A block's argument is a template expression written as text (`count()`), so the argument
// is checked with the placeholders of a translation. In a plural, `#` is the count. A literal `{`,
// `}`, `#` or `'` is quoted: `'{'`, `'}'`, `'#'`, and `''` for an apostrophe.
//
// The compiled message is template text: a select is a `@match`, a plural is a `@match` on
// `$plural` (the count's category in the build's locale), and an exact `=N` case is an `@if` before
// it. Text is escaped, and so are braces, which the template's blocks would otherwise read.

import type { Part } from "./markers.ts";

/** A node of a message: text, a placeholder, the count of a plural (`#`), or a select or plural. */
export type IcuNode
  = | { readonly kind: "text"; readonly value: string }
    | { readonly kind: "placeholder"; readonly expression: string }
    | { readonly kind: "tag"; readonly index: number; readonly role: "open" | "close"; readonly markup: string }
    | { readonly kind: "hash"; readonly argument: string }
    | { readonly kind: "choice"; readonly type: "plural" | "select"; readonly argument: string; readonly cases: readonly IcuCase[] };

/** One case of a select or plural: its key, such as `female`, `one` or `=0`, and its nodes. */
export interface IcuCase {
  readonly key: string;
  readonly nodes: readonly IcuNode[];
}

/** A character of the text, or a placeholder: the message's parts, one token each. */
type Token
  = | { readonly kind: "char"; readonly value: string }
    | { readonly kind: "placeholder"; readonly expression: string }
    | { readonly kind: "tag"; readonly index: number; readonly role: "open" | "close"; readonly markup: string };

/** The plural categories of CLDR, which a plural's case may name. */
const PLURAL_CATEGORIES: ReadonlySet<string> = new Set(["zero", "one", "two", "few", "many", "other"]);
/** An exact plural case: `=0`, `=1`, and so on. */
const EXACT_CASE = /^=\d+$/;
/** A select's case: a word, such as `female` or `other`. */
const SELECT_CASE = /^[\w-]+$/;
/** The characters an apostrophe escapes. */
const ESCAPABLE = "{}#'";

/**
 * Reads the ICU messages of a message's parts.
 *
 * @param parts The message's parts.
 * @returns The nodes, in order.
 * @throws If a block is wrong: a brace not closed, a case with no name, a plural case that is not
 *   `=N` or a CLDR category, a block with no `other` case, or a stray `{` or `}`.
 */
export function parseIcu(parts: readonly Part[]): IcuNode[] {
  return new IcuParser(tokensOf(parts))
    .parse();
}

/**
 * The arguments of a message: its placeholders, and the argument of each select and plural, in
 * order. A translation must have the same arguments as its source, each as often.
 *
 * @param nodes The nodes of the message.
 * @returns The argument expressions.
 */
export function argumentsOf(nodes: readonly IcuNode[]): string[] {
  return nodes.flatMap((node) => {
    if (node.kind === "placeholder") {
      return [node.expression];
    }
    if (node.kind === "tag") {
      return [tagLabel(node.index, node.role)];
    }
    if (node.kind === "choice") {
      return [node.argument, ...node.cases.flatMap((item) => argumentsOf(item.nodes))];
    }
    return [];
  });
}

/**
 * Whether a message has a select or a plural. Only those need compiling: other text is the same
 * whether it is compiled or not.
 *
 * @param nodes The nodes of the message.
 * @returns Whether a select or plural is among them.
 */
export function hasChoice(nodes: readonly IcuNode[]): boolean {
  return nodes.some((node) => node.kind === "choice");
}

/**
 * The template text of a message's nodes: text escaped, placeholders as `{{ }}`, and each select
 * and plural as the blocks that choose its form.
 *
 * @param nodes The nodes of the message.
 * @param locale The build's locale, which a plural's category is found in; the browser's if none.
 * @returns The template text.
 */
export function templateOf(nodes: readonly IcuNode[], locale?: string): string {
  return nodes.map((node) => {
    switch (node.kind) {
      case "text":
        return escapeText(node.value);
      case "placeholder":
        return `{{ ${node.expression} }}`;
      case "hash":
        return `{{ ${node.argument} }}`;
      case "tag":
        return node.markup;
      case "choice":
        return node.type === "select"
          ? selectTemplate(node, locale)
          : pluralTemplate(node, locale);
    }
  })
    .join("");
}

/** The tokens of the parts: each character of the text, and each placeholder. */
function tokensOf(parts: readonly Part[]): Token[] {
  return parts.flatMap((part): Token[] => {
    switch (part.kind) {
      case "text":
        return [...part.value].map((value) => ({ kind: "char", value }));
      case "placeholder":
        return [{ kind: "placeholder", expression: part.expression }];
      case "tag":
        return [{ kind: "tag", index: part.index, role: part.role, markup: part.markup }];
    }
  });
}

/** The parser: reads the tokens into nodes, from the first token. */
class IcuParser {
  private pos = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  /** The nodes of the whole message. */
  parse(): IcuNode[] {
    return this.nodes(undefined, false);
  }

  /**
   * The nodes up to the end of the tokens, or, inside a case, up to its closing brace.
   *
   * @param count The argument of the enclosing plural, which `#` is; undefined outside one.
   * @param inCase Whether this is the body of a case, which a `}` closes.
   * @returns The nodes.
   */
  private nodes(count: string | undefined, inCase: boolean): IcuNode[] {
    const out: IcuNode[] = [];
    let text = "";
    const flush = (): void => {
      if (text !== "") {
        out.push({ kind: "text", value: text });
        text = "";
      }
    };
    for (;;) {
      const token = this.tokens[this.pos];
      if (token === undefined) {
        if (inCase) {
          throw new Error(`an i18n message has a case with no "}" to close it`);
        }
        break;
      }
      this.pos += 1;
      if (token.kind === "placeholder") {
        flush();
        out.push({ kind: "placeholder", expression: token.expression });
        continue;
      }
      if (token.kind === "tag") {
        flush();
        out.push({ kind: "tag", index: token.index, role: token.role, markup: token.markup });
        continue;
      }
      const next = this.tokens[this.pos];
      if (token.value === "'" && next?.kind === "char" && ESCAPABLE.includes(next.value)) {
        // `''` is one apostrophe; `'{'` is one brace, quoted by its closing apostrophe.
        text += next.value;
        this.pos += 1;
        const closing = this.tokens[this.pos];
        if (next.value !== "'" && closing?.kind === "char" && closing.value === "'") {
          this.pos += 1;
        }
      } else if (token.value === "{") {
        flush();
        out.push(this.choice(count));
      } else if (token.value === "}") {
        if (!inCase) {
          throw new Error(`an i18n message has a "}" with no "{" before it: write it as '}'`);
        }
        flush();
        return out;
      } else if (token.value === "#" && count !== undefined) {
        flush();
        out.push({ kind: "hash", argument: count });
      } else {
        text += token.value;
      }
    }
    flush();
    return out;
  }

  /**
   * A select or plural block, from its argument to its closing brace; the opening one is read.
   *
   * @param count The argument of an enclosing plural, which `#` in a select is.
   * @returns The block.
   */
  private choice(count: string | undefined): IcuNode {
    const argument = this.until([","], "the argument of a select or plural");
    this.pos += 1;
    const type = this.until([","], "the type of a block");
    this.pos += 1;
    if (type !== "plural" && type !== "select") {
      throw new Error(`an i18n block is "${type}", but only "plural" and "select" are supported`);
    }
    const cases: IcuCase[] = [];
    for (;;) {
      this.skipSpaces();
      const token = this.tokens[this.pos];
      if (token === undefined) {
        throw new Error(`an i18n ${type} has no "}" to close it`);
      }
      if (token.kind === "char" && token.value === "}") {
        this.pos += 1;
        break;
      }
      const key = this.until(["{"], "a case name");
      this.pos += 1;
      if (key === "") {
        throw new Error(`an i18n ${type} has a case with no name`);
      }
      if (cases.some((item) => item.key === key)) {
        throw new Error(`an i18n ${type} has the case "${key}" twice`);
      }
      checkKey(type, key);
      cases.push({ key, nodes: this.nodes(type === "plural" ? argument : count, true) });
    }
    if (!cases.some((item) => item.key === "other")) {
      throw new Error(`an i18n ${type} of "${argument}" has no "other" case`);
    }
    return { kind: "choice", type, argument, cases };
  }

  /**
   * The text up to one of `stops`, trimmed; the stop is not read. A placeholder is not allowed.
   *
   * @param stops The characters that end the text.
   * @param what What the text is, for the error.
   * @returns The text.
   */
  private until(stops: readonly string[], what: string): string {
    let text = "";
    for (;;) {
      const token = this.tokens[this.pos];
      if (token === undefined) {
        throw new Error(`an i18n block is not closed: ${what} has no "${stops[0]}" after it`);
      }
      if (token.kind === "placeholder") {
        throw new Error(`${what} of an i18n block cannot hold a placeholder: ${token.expression}`);
      }
      if (token.kind === "tag") {
        throw new Error(`${what} of an i18n block cannot hold a tag: ${tagLabel(token.index, token.role)}`);
      }
      if (stops.includes(token.value)) {
        return text.trim();
      }
      if (token.value === "{" || token.value === "}") {
        throw new Error(`${what} of an i18n block cannot hold "${token.value}"`);
      }
      text += token.value;
      this.pos += 1;
    }
  }

  /** Reads past whitespace between the cases of a block. */
  private skipSpaces(): void {
    for (;;) {
      const token = this.tokens[this.pos];
      if (token?.kind !== "char" || token.value.trim() !== "") {
        return;
      }
      this.pos += 1;
    }
  }
}

/**
 * The label of a tag in a message: `<0>` for the start tag of the first inline element, `</0>` for
 * its end tag. It is what a translator sees and keeps.
 *
 * @param index The element's number in its message.
 * @param role Whether this is its start tag or its end tag.
 * @returns The label.
 */
export function tagLabel(index: number, role: "open" | "close"): string {
  return role === "open" ? `<${index}>` : `</${index}>`;
}

/**
 * Checks a case's name for its block: a plural's is `=N` or a CLDR category, a select's a word.
 *
 * @param type The block's type.
 * @param key The case's name.
 * @throws If the name is not one the block can have.
 */
function checkKey(type: "plural" | "select", key: string): void {
  if (type === "plural" && !EXACT_CASE.test(key) && !PLURAL_CATEGORIES.has(key)) {
    throw new Error(`an i18n plural has the case "${key}", which is not =N or a CLDR category`);
  }
  if (type === "select" && !SELECT_CASE.test(key)) {
    throw new Error(`an i18n select has the case "${key}", which is not a word`);
  }
}

/**
 * The `@match` that chooses a select's case by its argument.
 *
 * @param node The select.
 * @param locale The build's locale.
 * @returns The template text.
 */
function selectTemplate(node: Extract<IcuNode, { kind: "choice" }>, locale: string | undefined): string {
  const cases = node.cases.map((item) => item.key === "other"
    ? `@default { ${templateOf(item.nodes, locale)} }`
    : `@case "${item.key}" { ${templateOf(item.nodes, locale)} }`);
  return `@match ${node.argument} { ${cases.join(" ")} }`;
}

/**
 * The blocks that choose a plural's case: the exact `=N` cases first, then the `$plural` category.
 *
 * @param node The plural.
 * @param locale The build's locale, which the category is found in.
 * @returns The template text.
 */
function pluralTemplate(node: Extract<IcuNode, { kind: "choice" }>, locale: string | undefined): string {
  const argument = node.argument;
  const body = (item: IcuCase): string => templateOf(item.nodes, locale);
  const localeArgument = locale === undefined ? "" : `, "${locale}"`;
  const categories = node.cases.filter((item) => !EXACT_CASE.test(item.key));
  const cases = categories.map((item) => item.key === "other"
    ? `@default { ${body(item)} }`
    : `@case "${item.key}" { ${body(item)} }`);
  const category = `@match $plural(${argument}${localeArgument}) { ${cases.join(" ")} }`;
  const exact = node.cases.filter((item) => EXACT_CASE.test(item.key));
  if (exact.length === 0) {
    return category;
  }
  const tests = exact.map((item, index) =>
    `${index === 0 ? "@if" : "@else if"} (${argument} === ${item.key.slice(1)}) { ${body(item)} }`);
  return `${tests.join(" ")} @else { ${category} }`;
}

/**
 * Escapes text for a template: `&` and `<` as entities, and braces too, so the template's blocks do
 * not read them.
 *
 * @param text The text.
 * @returns The escaped text.
 */
function escapeText(text: string): string {
  return text.replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");
}
