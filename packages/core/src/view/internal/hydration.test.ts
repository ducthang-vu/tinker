// The Hydration class on its own: server HTML written by hand, with the marks a server writes.

import { describe, expect, test, vi } from "vitest";
import { Hydration } from "./hydration.ts";

/**
 * A host holding `html`, as the server's page holds it, and a hydration started on it.
 *
 * @param html The server's children of the host.
 * @returns The host, the hydration, and the failure and rebuild callbacks.
 */
function started(html: string) {
  const host = document.createElement("tk-app");
  host.innerHTML = html;
  const hydration = new Hydration();
  const failed = vi.fn<(reason: string) => void>();
  const rebuilt = vi.fn<(reason: string) => void>();
  hydration.start(host, failed, rebuilt);
  return { host, hydration, failed, rebuilt };
}

const element = (name: string) => () => document.createElement(name);
const text = (value: string) => () => document.createTextNode(value);
const comment = () => document.createComment("");

describe("Hydration, with texts", () => {
  test("drops the separator between two texts and adopts both", () => {
    const { host, hydration } = started("<p>a<!--tk-sep-->b</p>");
    const p = hydration.within(host, () => hydration.element("p", element("p")));
    const [a, b] = hydration.within(p, () => [
      hydration.text("a", text("a")),
      hydration.text(undefined, text("x")),
    ]);
    expect([...p.childNodes])
      .toEqual([a, b]);
    expect(hydration.finish())
      .toBeUndefined();
  });

  test("puts an empty text in place of its mark", () => {
    const { host, hydration } = started("<p><!--tk-empty--></p>");
    const p = hydration.within(host, () => hydration.element("p", element("p")));
    const empty = hydration.within(p, () => hydration.text(undefined, text("")));
    expect([...p.childNodes])
      .toEqual([empty]);
    expect(hydration.finish())
      .toBeUndefined();
  });

  test("fails where a bound text meets another node", () => {
    const { host, hydration, failed } = started("<p><b></b></p>");
    const p = hydration.within(host, () => hydration.element("p", element("p")));
    hydration.within(p, () => hydration.text(undefined, text("")));
    expect(failed)
      .toHaveBeenCalledWith("expected a text in <p>, found <b>");
  });
});

describe("Hydration, with regions", () => {
  test("adopts a region nested in another, each with its anchor", () => {
    const { host, hydration } = started("<!--[--><!--[--><!----><!---->");
    const [outer, inner] = hydration.within(host, () => {
      const anchor = hydration.anchor(comment);
      return [anchor, hydration.inRegion(anchor, () => hydration.anchor(comment))];
    });
    expect(outer)
      .toBe(host.lastChild);
    expect(inner)
      .toBe(host.childNodes[2]);
    expect(hydration.finish())
      .toBeUndefined();
    expect(host.innerHTML)
      .toBe("<!----><!---->");
  });

  test("fails on a region mark with no anchor, naming the mark", () => {
    const { host, hydration, failed } = started("<!--[--><p></p>");
    hydration.within(host, () => hydration.element("p", element("p")));
    expect(failed)
      .toHaveBeenCalledWith("expected <p> in <tk-app>, found the comment \"[\"");
  });

  test("passes a view container's region, adopted after its element", () => {
    const { host, hydration } = started("<div></div><!--[--><!----><p></p>");
    hydration.within(host, () => {
      const div = hydration.element("div", element("div"));
      hydration.anchorAfter(div, comment);
      hydration.element("p", element("p"));
    });
    expect(hydration.finish())
      .toBeUndefined();
  });

  test("fails where an element has no view container after it", () => {
    const { host, hydration, failed } = started("<div></div><p></p>");
    hydration.within(host, () => {
      const div = hydration.element("div", element("div"));
      hydration.anchorAfter(div, comment);
    });
    expect(failed)
      .toHaveBeenCalledWith("expected the view container after <div>, found <p>");
  });

  test("fails where a view container's region is already adopted", () => {
    const { host, hydration, failed } = started("<div></div><!--[--><!---->");
    hydration.within(host, () => {
      const div = hydration.element("div", element("div"));
      hydration.anchorAfter(div, comment);
      hydration.anchorAfter(div, comment);
    });
    expect(failed)
      .toHaveBeenCalledWith("expected the view container after <div>, found the comment \"[\"");
  });

  test("gives an anchor made early the region after the nodes before it", () => {
    const { host, hydration } = started("<span></span><!--[--><p></p><!---->");
    const anchor = document.createComment("");
    hydration.within(host, () => {
      hydration.element("span", element("span"));
      hydration.adoptAnchor(anchor);
      hydration.inRegion(anchor, () => hydration.element("p", element("p")));
    });
    expect(host.lastChild)
      .toBe(anchor);
    expect(hydration.finish())
      .toBeUndefined();
  });

  test("fails where an anchor made early finds no region", () => {
    const { host, hydration, failed } = started("<span></span><p></p>");
    hydration.within(host, () => {
      hydration.element("span", element("span"));
      hydration.adoptAnchor(document.createComment(""));
    });
    expect(failed)
      .toHaveBeenCalledWith("expected the start of a region in <tk-app>, found <p>");
  });

  test("leaves an anchor made early alone where nothing is adopted", () => {
    const { hydration, failed } = started("");
    hydration.adoptAnchor(document.createComment(""));
    expect(failed)
      .not.toHaveBeenCalled();
  });

  test("fails at the end on a region nothing adopted", () => {
    const { host, hydration } = started("<!--[--><p></p><!---->");
    hydration.within(host, () => undefined);
    expect(hydration.finish())
      .toBe("the server rendered the views of a block or a view container that the browser did "
        + "not render");
  });
});

describe("Hydration, failing", () => {
  test("fails where a slot's content is not marked", () => {
    const { host, hydration, failed } = started("<p></p>");
    const nodes = [document.createElement("b")];
    expect(hydration.within(host, () => hydration.slot(nodes)))
      .toBe(nodes);
    expect(failed)
      .toHaveBeenCalledWith("expected the content of a <slot> in <tk-app>, found <p>");
  });

  test("puts a slot's content in place of the server's, past a slot nested in it (re-projected)", () => {
    const { host, hydration } = started(
      "<!--tk-slot--><!--tk-slot--><b></b><!--/tk-slot--><!--/tk-slot--><p></p>");
    const content = [document.createElement("u")];
    hydration.within(host, () => {
      hydration.slot(content);
      hydration.element("p", element("p"));
    });
    expect(hydration.finish())
      .toBeUndefined();
    expect(host.innerHTML)
      .toBe("<u></u><p></p>");
  });

  test("fails where a slot's content has no end mark", () => {
    const { host, hydration, failed } = started("<!--tk-slot--><b></b>");
    hydration.within(host, () => hydration.slot([]));
    expect(failed)
      .toHaveBeenCalledWith("expected the content of a <slot> in <tk-app>, found the comment "
        + "\"tk-slot\"");
  });

  test("reports the first failure only, once", () => {
    const { host, hydration, failed } = started("<p></p>");
    hydration.within(host, () => {
      hydration.element("b", element("b"));
      hydration.element("i", element("i"));
    });
    expect(failed)
      .toHaveBeenCalledOnce();
    expect(hydration.finish())
      .toBe("expected <b> in <tk-app>, found <p>");
  });
});

describe("Hydration, with regions", () => {
  test("passes a view container's region adopted inside a block", () => {
    const { host, hydration, rebuilt } = started("<!--[--><div></div><!--[--><!----><!---->");
    hydration.within(host, () => {
      const anchor = hydration.anchor(comment);
      hydration.inRegion(anchor, () => {
        const div = hydration.element("div", element("div"));
        hydration.anchorAfter(div, comment);
      });
    });
    expect(hydration.finish())
      .toBeUndefined();
    expect(rebuilt)
      .not.toHaveBeenCalled();
  });
});
