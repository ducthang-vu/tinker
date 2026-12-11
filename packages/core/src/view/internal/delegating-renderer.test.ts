import { describe, expect, test, vi } from "vitest";
import { DelegatingRenderer } from "./delegating-renderer.ts";
import { DomRenderer } from "./renderer.ts";
import { ServerMarksRenderer } from "./server-marks-renderer.ts";

describe("DelegatingRenderer", () => {
  test("hands every call to its inner renderer, with the same arguments", () => {
    const inner = new DomRenderer(document);
    const renderer = new DelegatingRenderer(inner);
    const element = document.createElement("div");
    const text = document.createTextNode("");
    const handler = (): void => undefined;
    const calls: [keyof DomRenderer, unknown[]][] = [
      ["createElement", ["div"]],
      ["addStyleSheet", ["a", "p {}"]],
      ["removeStyleSheet", ["a"]],
      ["createText", ["x"]],
      ["createComment", ["x"]],
      ["appendChild", [element, text]],
      ["insertBefore", [element, document.createTextNode(""), text]],
      ["removeChild", [element, text]],
      ["setText", [text, "y"]],
      ["setAttribute", [element, "id", "a"]],
      ["removeAttribute", [element, "id"]],
      ["setProperty", [element, "title", "t"]],
      ["propertyNameOf", [element, "title"]],
      ["addClass", [element, "on"]],
      ["removeClass", [element, "on"]],
      ["setStyle", [element, "color", "red"]],
      ["removeStyle", [element, "color"]],
      ["listen", [element, "click", handler]],
    ];
    for (const [name, args] of calls) {
      const spy = vi.spyOn(inner, name);
      (renderer[name] as (...args: unknown[]) => unknown)(...args);
      expect(spy)
        .toHaveBeenCalledWith(...args);
    }
  });
});

describe("ServerMarksRenderer", () => {
  test("a node appended with no reference belongs to no region", () => {
    const renderer = new ServerMarksRenderer(new DomRenderer(document));
    const host = document.createElement("tk-app");
    renderer.insertBefore(host, document.createElement("p"), null);
    renderer.markRegions(host);
    expect(host.innerHTML)
      .toBe("<p></p>");
  });
});
