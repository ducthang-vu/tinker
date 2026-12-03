import { describe, expect, test } from "vitest";
import { escapeXml, parseXml } from "./xml.ts";

describe("parseXml", () => {
  test("reads elements, attributes and text, with the declaration and comments skipped", () => {
    const root = parseXml("<?xml version=\"1.0\"?><!-- a note --><a x=\"1\"><b>text</b><c y='2'/></a>");
    expect(root)
      .toEqual({
        name: "a",
        attributes: { x: "1" },
        children: [
          { name: "b", attributes: {}, children: ["text"] },
          { name: "c", attributes: { y: "2" }, children: [] },
        ],
      });
  });

  test("reads the predefined entities and character references", () => {
    const root = parseXml("<a t=\"&quot;&amp;&apos;\">&lt;&gt;&amp; &#65;&#x42;</a>");
    expect(root.attributes.t)
      .toBe("\"&'");
    expect(root.children)
      .toEqual(["<>& AB"]);
  });

  test("a comment inside an element is skipped", () => {
    expect(parseXml("<a>one<!-- two -->three</a>").children)
      .toEqual(["onethree"]);
  });

  test("refuses a document that is not well formed", () => {
    expect(() => parseXml("<a><b></a>"))
      .toThrow("</a> closes <b>");
    expect(() => parseXml("<a>"))
      .toThrow("<a> is not closed");
    expect(() => parseXml("<a>text"))
      .toThrow("<a> is not closed");
    expect(() => parseXml("<a x=1/>"))
      .toThrow("an attribute value must be quoted");
    expect(() => parseXml("<a x=\"1/>"))
      .toThrow("an attribute value is not closed");
    expect(() => parseXml("<a/>text"))
      .toThrow("unexpected text after the root element");
    expect(() => parseXml("<!DOCTYPE a><a/>"))
      .toThrow("declarations other than the XML declaration");
    expect(() => parseXml("<?xml version=\"1.0\""))
      .toThrow("\"?>\" is missing");
    expect(() => parseXml("<a>&nbsp;</a>"))
      .toThrow("the entity &nbsp; is not supported");
    expect(() => parseXml("<1/>"))
      .toThrow("a name is expected");
    expect(() => parseXml("a"))
      .toThrow("\"<\" is expected");
    expect(() => parseXml("<a b c/>"))
      .toThrow("\"=\" is expected");
  });
});

describe("escapeXml", () => {
  test("escapes the characters that are not text in XML", () => {
    expect(escapeXml("a < b & \"c\" > d"))
      .toBe("a &lt; b &amp; &quot;c&quot; &gt; d");
  });
});
