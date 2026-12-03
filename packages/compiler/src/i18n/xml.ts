// A small XML reader and writer for the XLIFF files the i18n step reads and writes. It covers what
// XLIFF needs here: elements, attributes, text, the five predefined entities, comments and the XML
// declaration. It does not cover DTDs, CDATA, namespaces by prefix, or processing instructions
// beyond the declaration: a file that uses them is refused, not guessed at.

/** An element read from XML: its name, its attributes, and its children (elements and text). */
export interface XmlElement {
  readonly name: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: "\"",
  apos: "'",
};

/**
 * Escapes text for an XML element's content or a double-quoted attribute value.
 *
 * @param text The text to escape.
 * @returns The text with `&`, `<`, `>` and `"` written as entities.
 */
export function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}

/**
 * Reads an XML document and returns its root element.
 *
 * @param text The document.
 * @returns The root element.
 * @throws If the document is not well formed, or uses a construct this reader does not cover.
 */
export function parseXml(text: string): XmlElement {
  const reader = new Reader(text);
  reader.skipProlog();
  const root = reader.element();
  reader.skipSpaces();
  if (!reader.atEnd()) {
    throw new Error(`XML: unexpected text after the root element, at ${reader.position}`);
  }
  return root;
}

/** The reading state: the text, and where the reader is in it. */
class Reader {
  position = 0;

  constructor(private readonly text: string) {}

  atEnd(): boolean {
    return this.position >= this.text.length;
  }

  skipSpaces(): void {
    while (!this.atEnd() && /\s/.test(this.text[this.position]!)) {
      this.position += 1;
    }
  }

  /** Skips the XML declaration, comments and whitespace before the root element. */
  skipProlog(): void {
    for (;;) {
      this.skipSpaces();
      if (this.text.startsWith("<?", this.position)) {
        this.skipPast("?>");
      } else if (this.text.startsWith("<!--", this.position)) {
        this.skipPast("-->");
      } else if (this.text.startsWith("<!", this.position)) {
        throw new Error("XML: declarations other than the XML declaration are not supported");
      } else {
        return;
      }
    }
  }

  skipPast(end: string): void {
    const index = this.text.indexOf(end, this.position);
    if (index === -1) {
      throw new Error(`XML: "${end}" is missing`);
    }
    this.position = index + end.length;
  }

  /** One element, from its start tag to its end tag (or to its own `/>`). */
  element(): XmlElement {
    this.expect("<");
    const name = this.name();
    const attributes: Record<string, string> = {};
    for (;;) {
      this.skipSpaces();
      if (this.text.startsWith("/>", this.position)) {
        this.position += 2;
        return { name, attributes, children: [] };
      }
      if (this.text[this.position] === ">") {
        this.position += 1;
        break;
      }
      const attribute = this.name();
      this.skipSpaces();
      this.expect("=");
      this.skipSpaces();
      attributes[attribute] = this.quoted();
    }
    const children = this.content(name);
    return { name, attributes, children };
  }

  /** The content of an element, up to its end tag `</name>`. */
  content(name: string): (XmlElement | string)[] {
    const children: (XmlElement | string)[] = [];
    let text = "";
    for (;;) {
      if (this.atEnd()) {
        throw new Error(`XML: <${name}> is not closed`);
      }
      if (this.text.startsWith("</", this.position)) {
        this.position += 2;
        const closing = this.name();
        this.skipSpaces();
        this.expect(">");
        if (closing !== name) {
          throw new Error(`XML: </${closing}> closes <${name}>`);
        }
        if (text !== "") {
          children.push(text);
        }
        return children;
      }
      if (this.text.startsWith("<!--", this.position)) {
        this.skipPast("-->");
      } else if (this.text[this.position] === "<") {
        if (text !== "") {
          children.push(text);
          text = "";
        }
        children.push(this.element());
      } else {
        text += this.characters();
      }
    }
  }

  /** Text up to the next `<`, with its entities read. */
  characters(): string {
    const end = this.text.indexOf("<", this.position);
    const stop = end === -1 ? this.text.length : end;
    const raw = this.text.slice(this.position, stop);
    this.position = stop;
    return decodeEntities(raw);
  }

  /** An XML name: letters, digits and `-_.:`. */
  name(): string {
    const match = /[A-Za-z_:][\w.:-]*/y;
    match.lastIndex = this.position;
    const found = match.exec(this.text);
    if (found === null) {
      throw new Error(`XML: a name is expected at ${this.position}`);
    }
    this.position += found[0].length;
    return found[0];
  }

  /** A quoted attribute value, with its entities read. */
  quoted(): string {
    const quote = this.text[this.position];
    if (quote !== "\"" && quote !== "'") {
      throw new Error(`XML: an attribute value must be quoted, at ${this.position}`);
    }
    const end = this.text.indexOf(quote, this.position + 1);
    if (end === -1) {
      throw new Error("XML: an attribute value is not closed");
    }
    const value = decodeEntities(this.text.slice(this.position + 1, end));
    this.position = end + 1;
    return value;
  }

  expect(char: string): void {
    if (this.text[this.position] !== char) {
      throw new Error(`XML: "${char}" is expected at ${this.position}`);
    }
    this.position += 1;
  }
}

/**
 * Reads the predefined entities and numeric character references of `raw`.
 *
 * @param raw The text as written.
 * @returns The text with its entities read.
 * @throws If an entity is not one of the predefined ones or a character reference.
 */
function decodeEntities(raw: string): string {
  return raw.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (match, body: string) => {
    if (body.startsWith("#x")) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith("#")) {
      return String.fromCodePoint(Number(body.slice(1)));
    }
    const value = ENTITIES[body];
    if (value === undefined) {
      throw new Error(`XML: the entity ${match} is not supported`);
    }
    return value;
  });
}
