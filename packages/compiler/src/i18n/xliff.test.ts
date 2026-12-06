import { describe, expect, test } from "vitest";
import { type Catalog, readXliff, writeXliff } from "./xliff.ts";
import type { Part } from "./markers.ts";

const text = (value: string): Part => ({ kind: "text", value });
const placeholder = (expression: string): Part => ({ kind: "placeholder", expression });

const CATALOG: Catalog = {
  version: "2.0",
  sourceLocale: "en",
  units: [{
    id: "checkout.save",
    meaning: "verb",
    description: "checkout button",
    parts: [text("Hello "), placeholder("name()"), text(" & <bye>")],
  }],
};

describe("writeXliff, version 2.0", () => {
  test("writes a unit with its notes, its source, and the placeholder's equivalent text", () => {
    expect(writeXliff(CATALOG))
      .toBe(`<?xml version="1.0" encoding="UTF-8"?>
<xliff xmlns="urn:oasis:names:tc:xliff:document:2.0" version="2.0" srcLang="en">
  <file id="messages">
    <unit id="checkout.save">
      <notes><note category="meaning">verb</note><note category="description">checkout button</note></notes>
      <segment>
        <source>Hello <ph id="1" equiv="{{ name() }}"/> &amp; &lt;bye&gt;</source>
      </segment>
    </unit>
  </file>
</xliff>
`);
  });

  test("writes the target locale and the target of a translated unit", () => {
    const xml = writeXliff({
      ...CATALOG,
      targetLocale: "fr",
      units: [{ ...CATALOG.units[0]!, target: [text("Bonjour "), placeholder("name()")] }],
    });
    expect(xml)
      .toContain("srcLang=\"en\" trgLang=\"fr\"");
    expect(xml)
      .toContain("<target>Bonjour <ph id=\"1\" equiv=\"{{ name() }}\"/></target>");
  });

  test("writes a unit with no notes without a notes element", () => {
    const xml = writeXliff({
      version: "2.0",
      sourceLocale: "en",
      units: [{ id: "x", meaning: "", description: "", parts: [text("A")] }],
    });
    expect(xml).not.toContain("<notes>");
  });
});

describe("writeXliff, version 1.2", () => {
  test("writes a trans-unit with its source, its notes, and the placeholder's equivalent text", () => {
    const xml = writeXliff({ ...CATALOG, version: "1.2", targetLocale: "fr" });
    expect(xml)
      .toContain("<xliff xmlns=\"urn:oasis:names:tc:xliff:document:1.2\" version=\"1.2\">");
    expect(xml)
      .toContain("source-language=\"en\" target-language=\"fr\"");
    expect(xml)
      .toContain("<trans-unit id=\"checkout.save\">");
    expect(xml)
      .toContain("<source>Hello <x id=\"1\" equiv-text=\"{{ name() }}\"/> &amp; &lt;bye&gt;</source>");
    expect(xml)
      .toContain("<note from=\"meaning\">verb</note>");
    expect(xml)
      .toContain("<note from=\"description\">checkout button</note>");
  });

  test("writes a 1.2 unit's target", () => {
    const xml = writeXliff({
      version: "1.2",
      sourceLocale: "en",
      units: [{ id: "x", meaning: "", description: "", parts: [text("A")], target: [text("B")] }],
    });
    expect(xml)
      .toContain("<target>B</target>");
    expect(xml).not.toContain("<note");
  });
});

describe("readXliff", () => {
  test("reads back a 2.0 catalog it wrote, with its targets", () => {
    const written: Catalog = {
      ...CATALOG,
      targetLocale: "fr",
      units: [{ ...CATALOG.units[0]!, target: [text("Salut "), placeholder("name()"), text(" & <au revoir>")] }],
    };
    const read = readXliff(writeXliff(written));
    expect(read)
      .toEqual({
        version: "2.0",
        sourceLocale: "en",
        targetLocale: "fr",
        units: [{
          id: "checkout.save",
          meaning: "verb",
          description: "checkout button",
          parts: [],
          target: [text("Salut "), placeholder("name()"), text(" & <au revoir>")],
        }],
      });
  });

  test("reads a 1.2 catalog it wrote, with its targets", () => {
    const written: Catalog = {
      version: "1.2",
      sourceLocale: "en",
      targetLocale: "fr",
      units: [{ id: "x", meaning: "m", description: "", parts: [text("A")], target: [text("B"), placeholder("n")] }],
    };
    const read = readXliff(writeXliff(written));
    expect(read.version)
      .toBe("1.2");
    expect(read.targetLocale)
      .toBe("fr");
    expect(read.units[0])
      .toEqual({
        id: "x",
        meaning: "m",
        description: "",
        parts: [],
        target: [text("B"), placeholder("n")],
      });
  });

  test("a unit with no target has none", () => {
    const read = readXliff(writeXliff(CATALOG));
    expect(read.units[0]!.target)
      .toBeUndefined();
    expect(read.targetLocale)
      .toBeUndefined();
  });

  test("reads an XLIFF 1.2 file written by another tool, with its source-language", () => {
    const read = readXliff(`<?xml version="1.0"?>
<xliff version="1.2">
  <file source-language="en" target-language="de">
    <body>
      <trans-unit id="a">
        <source>Go</source>
        <target>Los</target>
      </trans-unit>
    </body>
  </file>
</xliff>`);
    expect(read.sourceLocale)
      .toBe("en");
    expect(read.targetLocale)
      .toBe("de");
    expect(read.units[0]!.target)
      .toEqual([text("Los")]);
  });

  test("refuses a document that is not XLIFF, or has no supported version", () => {
    expect(() => readXliff("<html/>"))
      .toThrow("The XLIFF file's root element is <html>, not <xliff>");
    expect(() => readXliff("<xliff version=\"3.0\"><file/></xliff>"))
      .toThrow("XLIFF version \"3.0\" is not supported");
    expect(() => readXliff("<xliff version=\"2.0\"/>"))
      .toThrow("has no <file> element");
    expect(() => readXliff("<xliff version=\"2.0\"><file/></xliff>"))
      .toThrow("names no source locale");
  });

  test("refuses a unit with no id", () => {
    expect(() => readXliff("<xliff version=\"2.0\" srcLang=\"en\"><file><unit><segment><target>x</target></segment></unit></file></xliff>"))
      .toThrow("An XLIFF unit has no id");
  });

  test("a note's text is its text, with no element inside it", () => {
    const read = readXliff("<xliff version=\"2.0\" srcLang=\"en\"><file><unit id=\"a\"><notes><note category=\"meaning\">a<b/>b</note></notes><segment><target>x</target></segment></unit></file></xliff>");
    expect(read.units[0]!.meaning)
      .toBe("ab");
  });

  test("refuses a placeholder with no equivalent text", () => {
    expect(() => readXliff("<xliff version=\"2.0\" srcLang=\"en\"><file><unit id=\"a\"><segment><target><ph id=\"1\"/></target></segment></unit></file></xliff>"))
      .toThrow("the equivalent text \"\", which is neither {{ … }} nor a tag");
  });

  test("refuses a target element other than a placeholder, or a placeholder without {{ }}", () => {
    expect(() => readXliff("<xliff version=\"2.0\" srcLang=\"en\"><file><unit id=\"a\"><segment><target><b/></target></segment></unit></file></xliff>"))
      .toThrow("A translation holds <b>");
    expect(() => readXliff("<xliff version=\"2.0\" srcLang=\"en\"><file><unit id=\"a\"><segment><target><ph id=\"1\" equiv=\"x\"/></target></segment></unit></file></xliff>"))
      .toThrow("the equivalent text \"x\", which is neither {{ … }} nor a tag");
  });
});

describe("inline elements in a catalog", () => {
  const tag = (index: number, role: "open" | "close", markup = ""): Part => ({ kind: "tag", index, role, markup });

  test("writes each tag as a placeholder whose equivalent text is its label, in 2.0 and 1.2", () => {
    const parts: Part[] = [text("Read "), tag(0, "open", "<a href=\"/g\">"), text("the guide"), tag(0, "close", "</a>")];
    expect(writeXliff({ version: "2.0", sourceLocale: "en", units: [{ id: "a", meaning: "", description: "", parts }] }))
      .toContain("<source>Read <ph id=\"1\" equiv=\"&lt;0&gt;\"/>the guide<ph id=\"2\" equiv=\"&lt;/0&gt;\"/></source>");
    expect(writeXliff({ version: "1.2", sourceLocale: "en", units: [{ id: "a", meaning: "", description: "", parts }] }))
      .toContain("<source>Read <x id=\"1\" equiv-text=\"&lt;0&gt;\"/>the guide<x id=\"2\" equiv-text=\"&lt;/0&gt;\"/></source>");
  });

  test("reads a translation's tags as tags, with no markup of their own", () => {
    const xml = "<xliff version=\"2.0\" srcLang=\"en\"><file><unit id=\"a\"><segment><target><ph id=\"1\" equiv=\"&lt;0&gt;\"/>le guide<ph id=\"2\" equiv=\"&lt;/0&gt;\"/></target></segment></unit></file></xliff>";
    expect(readXliff(xml).units[0]!.target)
      .toEqual([tag(0, "open"), text("le guide"), tag(0, "close")]);
  });
});
