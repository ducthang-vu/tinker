// The i18n markers of a template: the `i18n` attribute on an element marks its text as a message.
//
//   <button i18n="verb|checkout button@@checkout.save">Save</button>
//   <p i18n>Hello {{ name() }}</p>
//
// The value is `meaning|description@@id`, and each part is optional. Without a `|`, the whole value
// is the description. Without `@@id`, the id is a hash of the meaning and the text.
//
// A message is the element's text, split into text, `{{ }}` placeholders, and tags. An inline
// element inside the text (a link, say) is a pair of tags, written as `<0>` and `</0>` in the
// message, so a translator moves them and does not change them; the compiler puts each element's
// own markup back. An element with a translation has its text replaced by the translation
// (placeholders and tags included), and its `i18n` attribute removed, so the attribute never
// reaches the DOM. An element with no translation keeps its source text. An inline element holds
// text only.
//
// An attribute is marked by `i18n-<name>` next to a static `<name>` attribute: that value is
// the message:
//
//   <img i18n-alt="@@photo" alt="Photo of the office">
//
// Its value is translated like text, but an attribute cannot hold `{{ }}`: the compiler does not
// interpolate attributes (bind one with `[name]` instead). The `i18n-<name>` marker is removed.

import { createHash } from "node:crypto";
import {
  type AttributeNode,
  type ElementNode,
  type Span,
  type TemplateNode,
  type TextNode,
  TinkerTemplateParser,
} from "@tinker/core/compiler";
import { argumentsOf, hasChoice, parseIcu, tagLabel, templateOf } from "./icu.ts";

/**
 * A piece of a message: text as written, a `{{ }}` placeholder by the expression inside, or a tag
 * of an inline element. A tag is numbered in the order of the elements of its message, and its
 * `markup` is the tag as the source writes it: a translation has none, and takes the source's.
 */
export type Part
  = | { readonly kind: "text"; readonly value: string }
    | { readonly kind: "placeholder"; readonly expression: string }
    | { readonly kind: "tag"; readonly index: number; readonly role: "open" | "close"; readonly markup: string };

/** One message of a template: its id, its notes for the translator, and its parts. */
export interface Message {
  readonly id: string;
  readonly meaning: string;
  readonly description: string;
  readonly parts: readonly Part[];
}

/** The translations of messages by id: the target parts of each. */
export type Translations = ReadonlyMap<string, readonly Part[]>;

/** The result of processing a template's markers. */
export interface MarkerResult {
  /** The template, with each i18n attribute removed and each translated text replaced. */
  readonly template: string;
  /** The messages, in the order of the template. */
  readonly messages: readonly Message[];
  /** The ids of the messages that have no translation, when translations were given. */
  readonly missing: readonly string[];
}

/** The `{{ }}` interpolation, its expression in the first group. */
const INTERPOLATION = /\{\{([\s\S]*?)\}\}/g;

/**
 * Splits text into parts: the text around each `{{ }}`, and each placeholder.
 *
 * @param text The text, with its `{{ }}` as written.
 * @returns The parts, in order; empty text gives no parts.
 */
export function partsOf(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const match of text.matchAll(INTERPOLATION)) {
    const index = match.index!;
    if (index > last) {
      parts.push({ kind: "text", value: text.slice(last, index) });
    }
    parts.push({ kind: "placeholder", expression: match[1]!.trim() });
    last = index + match[0].length;
  }
  if (last < text.length) {
    parts.push({ kind: "text", value: text.slice(last) });
  }
  return parts;
}

/**
 * The text of a message with its placeholders as written: `Hello {{ name }}`.
 *
 * @param parts The parts of the message.
 * @returns The text.
 */
export function messageTextOf(parts: readonly Part[]): string {
  return parts
    .map((part) => {
      switch (part.kind) {
        case "text":
          return part.value;
        case "placeholder":
          return `{{ ${part.expression} }}`;
        case "tag":
          return tagLabel(part.index, part.role);
      }
    })
    .join("");
}

/**
 * The id of a message without a custom one: a hash of its meaning and its text, so the same text
 * with the same meaning has the same id.
 *
 * @param meaning The meaning (may be empty).
 * @param parts The parts of the message.
 * @returns A 16-character hexadecimal id.
 */
export function messageId(meaning: string, parts: readonly Part[]): string {
  return createHash("sha256")
    .update(`${meaning}\u0000${messageTextOf(parts)}`)
    .digest("hex")
    .slice(0, 16);
}

/** The notes and the custom id in an `i18n` value. */
export interface MarkerValue {
  readonly meaning: string;
  readonly description: string;
  readonly id?: string;
}

/**
 * Reads an `i18n` value: `meaning|description@@id`, each part optional.
 *
 * @param value The value of the attribute, as written.
 * @returns The meaning, the description, and the id when one is given.
 * @throws If the id after `@@` is empty.
 */
export function parseMarker(value: string): MarkerValue {
  const at = value.indexOf("@@");
  const notes = at === -1 ? value : value.slice(0, at);
  const id = at === -1
    ? undefined
    : value.slice(at + 2)
        .trim();
  if (id === "") {
    throw new Error(`i18n="${value}": the id after "@@" is empty`);
  }
  const bar = notes.indexOf("|");
  const meaning = bar === -1
    ? ""
    : notes.slice(0, bar)
        .trim();
  const description = (bar === -1 ? notes : notes.slice(bar + 1)).trim();
  return id === undefined ? { meaning, description } : { meaning, description, id };
}

/**
 * Processes the i18n markers of a template. Every element with an `i18n` attribute is a message:
 * its attribute is removed, and, when `translations` are given, its text is replaced by the
 * translation of its message. Every `i18n-<name>` attribute is a message too: its marker is
 * removed, and, when `translations` are given, the value of the static `<name>` attribute is
 * replaced by the translation. Without translations, the template only loses its attributes, and
 * the messages are the result (extraction).
 *
 * A template that does not parse is returned as it is, with no messages: the compiler reports its
 * syntax errors.
 *
 * @param source The template source.
 * @param translations The translations by message id, or undefined to only extract the messages.
 * @returns The template, the messages, and the ids with no translation.
 * @throws If a marked element has no text, an inline element in it is not text only, two messages
 *   have one id, or its translation has different placeholders or tags from its source.
 */
export function processMarkers(
  source: string,
  translations?: Translations,
  locale?: string,
): MarkerResult {
  const { nodes, errors } = new TinkerTemplateParser()
    .parseAll(source);
  if (errors.length > 0) {
    return { template: source, messages: [], missing: [] };
  }
  const marked: ElementNode[] = [];
  collectMarked(nodes, marked);
  const messages: Message[] = [];
  const edits: Edit[] = [];
  const missing: string[] = [];
  for (const element of marked) {
    for (const item of markedOf(source, element, locale)) {
      const { message } = item;
      const seen = messages.find((other) => other.id === message.id);
      if (seen !== undefined) {
        if (messageTextOf(seen.parts) !== messageTextOf(message.parts)) {
          throw new Error(`<${element.name}>: the id "${message.id}" is used for two different texts`);
        }
      } else {
        messages.push(message);
      }
      edits.push(...item.removals);
      const target = translations?.get(message.id);
      if (translations !== undefined && target === undefined) {
        missing.push(message.id);
      }
      if (target !== undefined) {
        checkPlaceholders(message, target);
        edits.push(...item.translate(target));
      } else if (hasChoice(parseIcu(message.parts))) {
        // A select or plural in the source is compiled even without a translation.
        edits.push(...item.translate(message.parts));
      }
    }
  }
  return { template: applyEdits(source, edits), messages, missing };
}

/** A change to the source: the range `start` to `end` is replaced by `text`. */
interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/**
 * The elements with an `i18n` attribute or an `i18n-<name>` attribute, in the order of the
 * template. An element with `i18n` is not searched further: its content is its message.
 *
 * @param nodes The nodes to search.
 * @param found The list the marked elements are added to.
 */
function collectMarked(nodes: readonly TemplateNode[], found: ElementNode[]): void {
  for (const node of nodes) {
    if (node.kind !== "element") {
      continue;
    }
    const marked = node.attributes.some((attribute) =>
      attribute.name === "i18n" || isAttributeMarker(attribute.name));
    if (marked) {
      found.push(node);
    }
    if (!node.attributes.some((attribute) => attribute.name === "i18n")) {
      collectMarked(node.children, found);
    }
  }
}

/** Whether an attribute name marks an attribute's text: `i18n-<name>`. */
function isAttributeMarker(name: string): boolean {
  return name.startsWith("i18n-");
}

/** A message of a marked element, with the edits that remove its markers and translate it. */
interface Marked {
  readonly message: Message;
  /** Removes the element's markers from the output, whether or not there is a translation. */
  readonly removals: readonly Edit[];
  /** Puts a translation in the output in place of the source text. */
  readonly translate: (target: readonly Part[]) => readonly Edit[];
}

/**
 * The messages of a marked element: its text (for `i18n`), and each attribute its `i18n-<name>`
 * marks.
 *
 * @param source The template source.
 * @param element The marked element.
 * @returns The messages, in the order of the attributes after the text.
 * @throws If a marker is wrong (see messageOf and attributeMarked).
 */
function markedOf(source: string, element: ElementNode, locale: string | undefined): Marked[] {
  const found: Marked[] = [];
  if (element.attributes.some((attribute) => attribute.name === "i18n")) {
    const message = messageOf(source, element);
    found.push({
      message,
      removals: [removalOf(source, element, "i18n")],
      translate: (target) => [{
        ...textSpan(element),
        text: templateOf(parseIcu(withMarkup(target, message.parts)), locale),
      }],
    });
  }
  for (const attribute of element.attributes) {
    if (isAttributeMarker(attribute.name)) {
      found.push(attributeMarked(source, element, attribute));
    }
  }
  return found;
}

/**
 * The message of an `i18n-<name>` attribute: the value of the static `<name>` attribute of the
 * element, which must have text and no `{{ }}`, since an attribute is not interpolated.
 *
 * @param source The template source.
 * @param element The marked element.
 * @param marker The `i18n-<name>` attribute.
 * @returns The message, and the edits that remove the marker and put a translation in the value.
 * @throws If the element has no static `<name>` attribute, its value has `{{ }}` or no text, or the
 *   name after `i18n-` is empty.
 */
function attributeMarked(source: string, element: ElementNode, marker: AttributeNode): Marked {
  const name = marker.name.slice("i18n-".length);
  const tag = `<${element.name}>`;
  if (name === "") {
    throw new Error(`${tag}: "${marker.name}" names no attribute`);
  }
  const value = element.attributes.find((attribute) => attribute.name === name);
  if (value === undefined) {
    throw new Error(`${tag}: ${marker.name} needs a static ${name} attribute`);
  }
  if (value.value.includes("{{")) {
    throw new Error(`${tag}: ${name} holds {{ }}, which an attribute cannot: bind it with [${name}]`);
  }
  if (value.value === "") {
    throw new Error(`${tag}: ${name} has no text to translate`);
  }
  const parts: Part[] = [{ kind: "text", value: value.value }];
  if (hasChoice(parseIcu(parts))) {
    throw new Error(`${tag}: ${name} holds a plural or select, which only text can hold`);
  }
  const { meaning, description, id } = parseMarker(marker.value);
  return {
    message: { id: id ?? messageId(meaning, parts), meaning, description, parts },
    removals: [removalOf(source, element, marker.name)],
    translate: (target) => {
      const range = attributeRangeOf(source, element, name);
      const leading = /^\s*/.exec(source.slice(range.start, range.end))![0];
      const text = messageTextOf(target);
      return [{ ...range, text: `${leading}${name}="${escapeAttribute(text)}"` }];
    },
  };
}

/**
 * The message of a marked element: its text, and the notes and id of its marker.
 *
 * @param source The template source.
 * @param element The marked element.
 * @returns The message, with its id (the custom one, or a hash).
 * @throws If the element has no text, or an inline element in it is not text only.
 */
function messageOf(source: string, element: ElementNode): Message {
  const attribute = element.attributes.find((item) => item.name === "i18n")!;
  if (element.children.length === 0) {
    throw new Error(`<${element.name}> has an i18n attribute but no text`);
  }
  const parts = partsOfContent(source, element);
  parseIcu(parts);
  const marker = parseMarker(attribute.value);
  return {
    id: marker.id ?? messageId(marker.meaning, parts),
    meaning: marker.meaning,
    description: marker.description,
    parts,
  };
}

/**
 * The parts of a marked element's content: its text, and each inline element in it as its start
 * tag, its text, and its end tag. The tags are numbered in order.
 *
 * @param source The template source.
 * @param element The marked element.
 * @returns The parts.
 * @throws If an inline element is not text only, or has an i18n marker.
 */
function partsOfContent(source: string, element: ElementNode): Part[] {
  const parts: Part[] = [];
  let text = "";
  let index = 0;
  for (const child of element.children) {
    if (child.kind !== "element") {
      text += (child as TextNode).value;
      continue;
    }
    checkInline(child);
    parts.push(...partsOf(text));
    text = "";
    parts.push({ kind: "tag", index, role: "open", markup: openMarkup(source, child) });
    parts.push(...partsOf(textOf(child)));
    parts.push({ kind: "tag", index, role: "close", markup: closeMarkup(source, child) });
    index += 1;
  }
  parts.push(...partsOf(text));
  return parts;
}

/**
 * Checks that an inline element of a message holds text, and has no marker of its own.
 *
 * @param element The inline element.
 * @throws If it has no text, holds an element, or has an i18n marker.
 */
function checkInline(element: ElementNode): void {
  if (element.children.length === 0) {
    throw new Error(`<${element.name}> is in a message with no text: an element in a message must hold text`);
  }
  if (element.children.some((child) => child.kind === "element")) {
    throw new Error(`<${element.name}> is in a message and holds an element: an element in a message holds only text`);
  }
  if (element.attributes.some((attribute) => attribute.name === "i18n" || isAttributeMarker(attribute.name))) {
    throw new Error(`<${element.name}> is in a message, so it cannot have an i18n marker`);
  }
}

/**
 * The text of an element with only text in it.
 *
 * @param element The element.
 * @returns The text.
 */
function textOf(element: ElementNode): string {
  return element.children
    .map((child) => (child as TextNode).value)
    .join("");
}

/**
 * The start tag of an element as the source writes it: from its `<` to the first character of its
 * text.
 *
 * @param source The template source.
 * @param element The element.
 * @returns The start tag.
 */
function openMarkup(source: string, element: ElementNode): string {
  return source.slice(spanOf(element).start, spanOf(element.children[0]!).start);
}

/**
 * The end tag of an element as the source writes it: from the end of its text to its end.
 *
 * @param source The template source.
 * @param element The element.
 * @returns The end tag.
 */
function closeMarkup(source: string, element: ElementNode): string {
  const last = element.children[element.children.length - 1]!;
  return source.slice(spanOf(last).end, spanOf(element).end);
}

/**
 * A translation with the source markup of each tag, which is what the compiler writes.
 *
 * @param target The translation's parts.
 * @param source The source message's parts, which hold the markup.
 * @returns The translation, with each tag's markup from the source.
 */
function withMarkup(target: readonly Part[], source: readonly Part[]): Part[] {
  const markup = new Map<string, string>();
  for (const part of source) {
    if (part.kind === "tag") {
      markup.set(tagLabel(part.index, part.role), part.markup);
    }
  }
  return target.map((part) => part.kind === "tag"
    ? { ...part, markup: markup.get(tagLabel(part.index, part.role))! }
    : part);
}

/**
 * The source range of an attribute of a marked element, from the space before it to its end.
 *
 * @param source The template source.
 * @param element The element, which has the attribute.
 * @param name The attribute's name, as written.
 * @returns The range, in the source.
 * @throws If the attribute is not in the element's start tag: a tree the parser did not make.
 */
function attributeRangeOf(source: string, element: ElementNode, name: string): Edit {
  const start = spanOf(element).start;
  // The attribute is read from the start tag, which ends at its `>`; the parser read it there.
  const range = attributeRange(source.slice(start, spanOf(element).end), name)!;
  return { start: start + range.start, end: start + range.end, text: "" };
}

/**
 * The edit that removes an attribute from the start tag of a marked element.
 *
 * @param source The template source.
 * @param element The marked element.
 * @param name The attribute's name, as written.
 * @returns The edit.
 */
function removalOf(source: string, element: ElementNode, name: string): Edit {
  return attributeRangeOf(source, element, name);
}

/**
 * The text of an attribute value as written in a template: `&` and `"` as entities.
 *
 * @param text The value.
 * @returns The escaped value, for a double-quoted attribute.
 */
function escapeAttribute(text: string): string {
  return text.replaceAll("&", "&amp;")
    .replaceAll("\"", "&quot;");
}

/**
 * The range of the attribute `name` in a start tag, including the space before it. The tag is
 * read as the parser reads it: quoted values are skipped, so a `name` inside a value is not found.
 *
 * @param tag The start tag, from `<` to its end.
 * @param name The attribute name.
 * @returns The range, or undefined when the tag has no such attribute.
 */
export function attributeRange(
  tag: string,
  name: string,
): { start: number; end: number } | undefined {
  let index = 1;
  while (index < tag.length && /[\w:.-]/.test(tag[index]!)) {
    index += 1;
  }
  while (index < tag.length) {
    const spaces = index;
    while (index < tag.length && /\s/.test(tag[index]!)) {
      index += 1;
    }
    if (tag[index] === ">" || tag.startsWith("/>", index) || index >= tag.length) {
      return undefined;
    }
    const nameStart = index;
    while (index < tag.length && !/[\s=>/]/.test(tag[index]!)) {
      index += 1;
    }
    const attributeName = tag.slice(nameStart, index);
    let end = index;
    const equals = /^\s*=\s*/.exec(tag.slice(index));
    if (equals !== null) {
      const valueStart = index + equals[0].length;
      const quote = tag[valueStart];
      end = quote === "\"" || quote === "'"
        ? tag.indexOf(quote, valueStart + 1) + 1
        : valueEnd(tag, valueStart);
    }
    if (attributeName === name) {
      return { start: spaces, end };
    }
    index = end;
  }
  return undefined;
}

/**
 * The end of an unquoted attribute value: the first space, `>` or `/>`.
 *
 * @param tag The start tag.
 * @param start Where the value starts.
 * @returns The offset just after the value.
 */
function valueEnd(tag: string, start: number): number {
  let index = start;
  while (index < tag.length && !/[\s>]/.test(tag[index]!) && !tag.startsWith("/>", index)) {
    index += 1;
  }
  return index;
}

/**
 * The span of the text an element's message covers: from its first text node to its last.
 *
 * @param element The marked element.
 * @returns The range, and the text to put there (the source text, which keeps it).
 */
function textSpan(element: ElementNode): Edit {
  const first = spanOf(element.children[0]!);
  const last = spanOf(element.children[element.children.length - 1]!);
  return { start: first.start, end: last.end, text: "" };
}

/**
 * The span of a node, which a parsed tree always has.
 *
 * @param node The node.
 * @returns Its span.
 * @throws If the node has no span: a tree the parser did not make.
 */
function spanOf(node: TemplateNode | ElementNode | AttributeNode): Span {
  // The parser sets a span on every element and text node it makes.
  return (node as { span: Span }).span;
}

/**
 * Checks that a translation has the placeholders and tags of its source, each as often as the
 * source has it, in any order; and that each inline element's end tag follows its start tag.
 *
 * @param message The message.
 * @param target The translation's parts.
 * @throws If the placeholders or tags differ, or an end tag comes before its start tag.
 */
function checkPlaceholders(message: Message, target: readonly Part[]): void {
  const source = argumentsOf(parseIcu(message.parts))
    .sort();
  const inOrder = argumentsOf(parseIcu(target));
  const translated = [...inOrder].sort();
  const same = source.length === translated.length
    && source.every((item, index) => item === translated[index]);
  if (!same) {
    throw new Error(
      `The translation of "${message.id}" has the placeholders ${JSON.stringify(translated)}, `
      + `but its source has ${JSON.stringify(source)}`,
    );
  }
  for (const label of inOrder) {
    const open = /^<(\d+)>$/.exec(label);
    if (open !== null && inOrder.indexOf(`</${open[1]}>`) < inOrder.indexOf(label)) {
      throw new Error(`The translation of "${message.id}" closes <${open[1]}> before it opens it`);
    }
  }
}

/**
 * Applies edits to a source. They do not overlap; they are applied from the end, so each offset
 * is still right when its turn comes.
 *
 * @param source The source.
 * @param edits The edits.
 * @returns The changed source.
 */
function applyEdits(source: string, edits: readonly Edit[]): string {
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), source);
}
