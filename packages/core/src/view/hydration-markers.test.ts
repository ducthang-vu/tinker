import { describe, expect, test } from "vitest";
import { EMPTY_TEXT, markTexts, TEXT_SEPARATOR } from "./hydration-markers.ts";

/** An element holding `nodes`, in this test's document. */
function holding(...nodes: Node[]): HTMLElement {
  const element = document.createElement("div");
  element.append(...nodes);
  return element;
}

/** A text node holding `value`. */
function text(value: string): Text {
  return document.createTextNode(value);
}

/** The element's children after an HTML round trip: what a browser parses back from its HTML. */
function parsedBack(element: Element): string[] {
  const copy = document.createElement("div");
  copy.innerHTML = element.innerHTML;
  return [...copy.childNodes].map((node) => node.nodeType === Node.TEXT_NODE
    ? `text:${node.textContent}`
    : `comment:${node.textContent}`);
}

describe("markTexts", () => {
  test("puts a separator between two texts next to each other", () => {
    const element = holding(text("Hello "), text("Ada"));
    markTexts(element);
    expect(element.innerHTML)
      .toBe(`Hello <!--${TEXT_SEPARATOR}-->Ada`);
    expect(parsedBack(element))
      .toEqual(["text:Hello ", `comment:${TEXT_SEPARATOR}`, "text:Ada"]);
  });

  test("marks an empty text, which the HTML would not hold", () => {
    const element = holding(document.createElement("b"), text(""));
    markTexts(element);
    expect(element.innerHTML)
      .toBe(`<b></b><!--${EMPTY_TEXT}-->`);
  });

  test("an empty text after a text gets the separator, then its own mark", () => {
    const element = holding(text("a"), text(""), text("b"));
    markTexts(element);
    expect(element.innerHTML)
      .toBe(`a<!--${TEXT_SEPARATOR}--><!--${EMPTY_TEXT}--><!--${TEXT_SEPARATOR}-->b`);
  });

  test("marks the texts of nested elements too", () => {
    const element = holding(holding(text("x"), text("y")));
    markTexts(element);
    expect(element.innerHTML)
      .toBe(`<div>x<!--${TEXT_SEPARATOR}-->y</div>`);
  });

  test("leaves texts apart from each other, and a comment between texts, as they are", () => {
    const element = holding(text("a"), document.createComment(""), text("b"),
      document.createElement("i"), text("c"));
    markTexts(element);
    expect(element.innerHTML)
      .toBe("a<!---->b<i></i>c");
  });

  test("leaves the content of a raw-text element as it is, where a comment would be text", () => {
    const area = document.createElement("textarea");
    area.append(text("a"), text("b"));
    const element = holding(area);
    markTexts(element);
    expect(area.childNodes)
      .toHaveLength(2);
    expect(element.innerHTML)
      .toBe("<textarea>ab</textarea>");
  });
});
