// XLIFF, the catalog format of the i18n step: one unit per message, with its source text, its
// notes for the translator, and (once translated) its target. Version 2.0 is written by default;
// version 1.2 is written and read too, for tools that only take it. Each placeholder is an inline
// element with its expression as its equivalent text, so a translator sees `{{ name() }}` and
// moves it without changing it. An inline element's tags are inline elements the same way, with
// their labels (`<0>`, `</0>`) as their equivalent text.

import { escapeXml, parseXml, type XmlElement } from "./xml.ts";
import type { Message, Part } from "./markers.ts";
import { tagLabel } from "./icu.ts";

/** The XLIFF versions the step writes and reads. */
export type XliffVersion = "1.2" | "2.0";

/** What a catalog holds: its locales, and its units (each with its target, once translated). */
export interface Catalog {
  readonly version: XliffVersion;
  readonly sourceLocale: string;
  readonly targetLocale?: string;
  /** The messages, with the target parts of each when the catalog has them. */
  readonly units: readonly CatalogUnit[];
}

/** One unit of a catalog: a message, and its translation when there is one. */
export interface CatalogUnit extends Message {
  readonly target?: readonly Part[];
}

/**
 * Writes a catalog as XLIFF.
 *
 * @param catalog The catalog: its version, its locales, and its units.
 * @returns The XLIFF document.
 */
export function writeXliff(catalog: Catalog): string {
  const body = catalog.version === "2.0" ? unitsV2(catalog) : unitsV1(catalog);
  return catalog.version === "2.0"
    ? wrapV2(catalog, body)
    : wrapV1(catalog, body);
}

/**
 * Reads an XLIFF document, of either version, into its locales and its units.
 *
 * @param text The XLIFF document.
 * @returns The catalog, with the target of each unit that has one.
 * @throws If the document is not XLIFF 1.2 or 2.0, or a unit has a target this step does not read.
 */
export function readXliff(text: string): Catalog {
  const root = parseXml(text);
  if (root.name !== "xliff") {
    throw new Error(`The XLIFF file's root element is <${root.name}>, not <xliff>`);
  }
  const version = root.attributes.version;
  if (version !== "1.2" && version !== "2.0") {
    throw new Error(`XLIFF version "${version}" is not supported: use 1.2 or 2.0`);
  }
  const file = findFirst(root, "file");
  if (file === undefined) {
    throw new Error("The XLIFF file has no <file> element");
  }
  const units = findAll(root, version === "2.0" ? "unit" : "trans-unit")
    .map((unit) => readUnit(unit));
  const sourceLocale = version === "2.0" ? root.attributes.srcLang : file.attributes["source-language"];
  const targetLocale = version === "2.0" ? root.attributes.trgLang : file.attributes["target-language"];
  if (sourceLocale === undefined) {
    throw new Error("The XLIFF file names no source locale");
  }
  return {
    version,
    sourceLocale,
    ...(targetLocale === undefined ? {} : { targetLocale }),
    units,
  };
}

/** The units of a 2.0 catalog. */
function unitsV2(catalog: Catalog): string {
  return catalog.units.map((unit) => {
    const notes = [
      ...(unit.meaning === "" ? [] : [`<note category="meaning">${escapeXml(unit.meaning)}</note>`]),
      ...(unit.description === "" ? [] : [`<note category="description">${escapeXml(unit.description)}</note>`]),
    ];
    const notesXml = notes.length === 0 ? "" : `\n      <notes>${notes.join("")}</notes>`;
    const target = unit.target === undefined
      ? ""
      : `\n        <target>${inlineV2(unit.target)}</target>`;
    return `    <unit id="${escapeXml(unit.id)}">${notesXml}
      <segment>
        <source>${inlineV2(unit.parts)}</source>${target}
      </segment>
    </unit>`;
  })
    .join("\n");
}

/** The units of a 1.2 catalog. */
function unitsV1(catalog: Catalog): string {
  return catalog.units.map((unit) => {
    const notes = [
      ...(unit.meaning === "" ? [] : [`<note from="meaning">${escapeXml(unit.meaning)}</note>`]),
      ...(unit.description === "" ? [] : [`<note from="description">${escapeXml(unit.description)}</note>`]),
    ];
    const target = unit.target === undefined
      ? ""
      : `\n        <target>${inlineV1(unit.target)}</target>`;
    return `      <trans-unit id="${escapeXml(unit.id)}">
        <source>${inlineV1(unit.parts)}</source>${target}${notes.map((note) => `\n        ${note}`)
          .join("")}
      </trans-unit>`;
  })
    .join("\n");
}

/**
 * The 2.0 document around its units.
 *
 * @param catalog The catalog.
 * @param units The units, as written.
 * @returns The document.
 */
function wrapV2(catalog: Catalog, units: string): string {
  const target = catalog.targetLocale === undefined ? "" : ` trgLang="${escapeXml(catalog.targetLocale)}"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<xliff xmlns="urn:oasis:names:tc:xliff:document:2.0" version="2.0" srcLang="${escapeXml(catalog.sourceLocale)}"${target}>
  <file id="messages">
${units}
  </file>
</xliff>
`;
}

/**
 * The 1.2 document around its units.
 *
 * @param catalog The catalog.
 * @param units The units, as written.
 * @returns The document.
 */
function wrapV1(catalog: Catalog, units: string): string {
  const target = catalog.targetLocale === undefined
    ? ""
    : ` target-language="${escapeXml(catalog.targetLocale)}"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<xliff xmlns="urn:oasis:names:tc:xliff:document:1.2" version="1.2">
  <file original="messages" datatype="plaintext" source-language="${escapeXml(catalog.sourceLocale)}"${target}>
    <body>
${units}
    </body>
  </file>
</xliff>
`;
}

/**
 * The inline content of a 2.0 segment: text, and each placeholder and tag as a `<ph>`.
 *
 * @param parts The parts.
 * @returns The XML.
 */
function inlineV2(parts: readonly Part[]): string {
  return inlineOf(parts, "ph", "equiv");
}

/**
 * The inline content of a 1.2 segment: text, and each placeholder and tag as an `<x>`.
 *
 * @param parts The parts.
 * @returns The XML.
 */
function inlineV1(parts: readonly Part[]): string {
  return inlineOf(parts, "x", "equiv-text");
}

/**
 * The inline content of a segment: its text, and each placeholder and tag as an inline element of
 * the given name, its equivalent text being what the translator sees.
 *
 * @param parts The parts.
 * @param name The inline element's name: `ph` or `x`.
 * @param equiv The attribute of the equivalent text: `equiv` or `equiv-text`.
 * @returns The XML.
 */
function inlineOf(parts: readonly Part[], name: string, equiv: string): string {
  let count = 0;
  return parts.map((part) => {
    if (part.kind === "text") {
      return escapeXml(part.value);
    }
    const shown = part.kind === "placeholder"
      ? `{{ ${part.expression} }}`
      : tagLabel(part.index, part.role);
    return `<${name} id="${(count += 1)}" ${equiv}="${escapeXml(shown)}"/>`;
  })
    .join("");
}

/**
 * Reads one unit: its id, its notes, and its target when it has one.
 *
 * @param unit The unit element.
 * @returns The unit, as a catalog unit. Its source is read from the source of the message, which
 *   the catalog does not need, so it is empty here.
 * @throws If the unit has no id, or a target holds an element this step does not read.
 */
function readUnit(unit: XmlElement): CatalogUnit {
  const id = unit.attributes.id;
  if (id === undefined) {
    throw new Error(`An XLIFF ${unit.name} has no id`);
  }
  const target = findFirst(unit, "target");
  const meaning = noteOf(unit, "meaning");
  const description = noteOf(unit, "description");
  return {
    id,
    meaning,
    description,
    parts: [],
    ...(target === undefined ? {} : { target: partsOf(target) }),
  };
}

/**
 * The text of a note of a unit, by its category (2.0) or its `from` (1.2).
 *
 * @param unit The unit element.
 * @param kind The kind of note.
 * @returns The text, or empty when the unit has no such note.
 */
function noteOf(unit: XmlElement, kind: string): string {
  const note = findAll(unit, "note")
    .find((item) =>
      item.attributes.category === kind || item.attributes.from === kind);
  return note === undefined ? "" : textOfElement(note);
}

/**
 * The parts of a target: its text, and each `<ph>` or `<x>` as the placeholder its equivalent
 * text names, or as the tag `<0>` or `</0>` names. A tag's markup is empty here: the compiler
 * takes it from the source.
 *
 * @param element The target element.
 * @returns The parts.
 * @throws If an element other than `<ph>` or `<x>` is in the target, or an inline element's
 *   equivalent text is neither `{{ … }}` nor a tag label.
 */
function partsOf(element: XmlElement): Part[] {
  return element.children.map((child): Part => {
    if (typeof child === "string") {
      return { kind: "text", value: child };
    }
    if (child.name !== "ph" && child.name !== "x") {
      throw new Error(`A translation holds <${child.name}>, which is not supported: use text, placeholders and tags`);
    }
    const equiv = child.attributes.equiv ?? child.attributes["equiv-text"] ?? "";
    const tag = /^(<\/?)(\d+)>$/.exec(equiv);
    if (tag !== null) {
      const role = tag[1] === "<" ? "open" : "close";
      return { kind: "tag", index: Number(tag[2]), role, markup: "" };
    }
    const match = /^\{\{([\s\S]*)\}\}$/.exec(equiv);
    if (match === null) {
      throw new Error(`An inline element in a translation has the equivalent text "${equiv}", which is neither {{ … }} nor a tag`);
    }
    return { kind: "placeholder", expression: match[1]!.trim() };
  })
    .filter((part) => part.kind !== "text" || part.value !== "");
}

/**
 * The text an element holds, its child elements left out.
 *
 * @param element The element.
 * @returns The text.
 */
function textOfElement(element: XmlElement): string {
  return element.children
    .filter((child): child is string => typeof child === "string")
    .join("");
}

/**
 * The first element named `name` under `element`, searching depth first.
 *
 * @param element The element to search under.
 * @param name The element name.
 * @returns The element, or undefined.
 */
function findFirst(element: XmlElement, name: string): XmlElement | undefined {
  return findAll(element, name)[0];
}

/**
 * Every element named `name` under `element`, in document order.
 *
 * @param element The element to search under.
 * @param name The element name.
 * @returns The elements.
 */
function findAll(element: XmlElement, name: string): XmlElement[] {
  return element.children.flatMap((child) => {
    if (typeof child === "string") {
      return [];
    }
    return child.name === name ? [child, ...findAll(child, name)] : findAll(child, name);
  });
}
