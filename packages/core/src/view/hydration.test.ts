// Hydration end to end (#432): a page rendered on a server (renderToString, over linkedom), then
// bootstrapped in the browser (jsdom), which adopts the server's nodes, or renders again and swaps
// when they do not match.

import { describe, expect, test, vi } from "vitest";
import { parseHTML } from "linkedom";
import { inject, provide } from "../di/index.ts";
import { signal } from "../signals/index.ts";
import { Component, Directive } from "./internal/authoring/decorators.ts";
import { ViewContainerRef } from "./internal/runtime/view-container-ref.ts";
import { DEV_MODE, DOCUMENT } from "./internal/tokens.ts";
import { bootstrap } from "./bootstrap.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { renderToString } from "./render-to-string.ts";
import { SWAP_TIMEOUT } from "./server-swap.ts";
import { REGION_START } from "./hydration-markers.ts";

const appPage = "<!doctype html><html><head></head><body><tk-app></tk-app></body></html>";

/**
 * The page a browser gets for `type`: rendered on a server, then parsed by the browser.
 *
 * @param type The root component the server renders.
 * @returns The browser's document, holding the server's HTML.
 */
async function serverPage(type: new () => object): Promise<Document> {
  const { html } = await renderToString(type, {
    document: parseHTML(appPage).document as unknown as Document,
  });
  const page = document.implementation.createHTMLDocument("");
  page.body.innerHTML = html.match(/<tk-app[\s\S]*<\/tk-app>/)![0];
  return page;
}

/**
 * Starts `type` in `page`, in development mode, with its warnings collected.
 *
 * @param type The root component.
 * @param page The browser's document.
 * @returns The app, and the warnings it gave.
 */
function start<T extends object>(type: new () => T, page: Document) {
  const warnings: string[] = [];
  const app = bootstrap(type, {
    providers: [provide(DOCUMENT, { useValue: page }), provide(DEV_MODE, { useValue: true })],
    onWarning: (message) => warnings.push(message),
  });
  return { app, warnings };
}

/** Whether the host still holds a region mark: the hydration has not ended. */
function hydrating(page: Document): boolean {
  const host = page.querySelector("tk-app")!;
  const walker = page.createTreeWalker(host, 128 /* NodeFilter.SHOW_COMMENT */);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if ((node as Comment).data === REGION_START) {
      return true;
    }
  }
  return false;
}

@Component({ selector: "tk-card", template: "<div class=\"card\"><slot></slot></div>" })
class Card {}

@Component({
  selector: "tk-app",
  template: "<h1>{{ title() }}</h1><button (click)=\"add()\">add</button>"
    + "<ul>@map items(); let item { <li>{{ item }}</li> }</ul>"
    + "@if (open()) {<p>open</p>}<tk-card><b>hi</b></tk-card>",
  imports: [Card],
})
class Todos {
  readonly title = signal("Todos");
  readonly items = signal(["a", "b"]);
  readonly open = signal(true);

  add(): void {
    this.items.update((items) => [...items, "c"]);
  }
}

describe("bootstrap, hydrating a page rendered on a server", () => {
  test("adopts the server's nodes: the same elements and texts, now bound", async () => {
    const page = await serverPage(Todos);
    const host = page.querySelector("tk-app")!;
    const h1 = host.querySelector("h1")!;
    const button = host.querySelector("button")!;
    const ul = host.querySelector("ul")!;
    const items = [...host.querySelectorAll("li")];
    const paragraph = host.querySelector("p")!;
    const title = h1.firstChild!;
    const { app, warnings } = start(Todos, page);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect([host.querySelector("h1"), host.querySelector("button"), host.querySelector("ul")])
      .toEqual([h1, button, ul]);
    expect(host.querySelector("h1")!.firstChild)
      .toBe(title);
    expect([...host.querySelectorAll("li")])
      .toEqual(items);
    expect(host.querySelector("p"))
      .toBe(paragraph);
    expect(warnings)
      .toEqual([]);
    // Bound: an event and a signal change reach the adopted nodes.
    button.dispatchEvent(new Event("click"));
    app.root.instance.title.set("Done");
    await vi.waitFor(() => expect(host.querySelectorAll("li"))
      .toHaveLength(3));
    expect(h1.textContent)
      .toBe("Done");
    expect([...host.querySelectorAll("li")].slice(0, 2))
      .toEqual(items);
    app.destroy();
  });

  test("binds each row of a @map to the server's row at its place", async () => {
    @Component({
      selector: "tk-app",
      template: "<ul>@map items(); let item; track item.id "
        + "{ <li>{{ item.name }}@if ($last) { <b>last</b> }</li> }</ul>",
    })
    class Rows {
      readonly items = signal([{ id: 1, name: "a" }, { id: 2, name: "b" }, { id: 3, name: "c" }]);
    }
    const page = await serverPage(Rows);
    const items = [...page.querySelectorAll("li")];
    const { app, warnings } = start(Rows, page);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(warnings)
      .toEqual([]);
    app.root.instance.items.update(([first, ...rest]) => [{ ...first!, name: "A" }, ...rest]);
    await vi.waitFor(() => expect(items[0]!.textContent)
      .toBe("A"));
    expect([...page.querySelectorAll("li")])
      .toEqual(items);
    app.destroy();
  });

  test("puts a component's content in its slot: built again, at the server's place", async () => {
    const page = await serverPage(Todos);
    const host = page.querySelector("tk-app")!;
    const card = host.querySelector("div.card")!;
    const { app } = start(Todos, page);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(host.querySelector("div.card"))
      .toBe(card);
    expect(card.innerHTML)
      .toBe("<b>hi</b>");
    app.destroy();
  });

  test("adopts the views of a view container, made after its element", async () => {
    @Component({ selector: "tk-item", template: "<em>item</em>" })
    class Item {}
    @Directive({ selector: "[list]" })
    class List {
      constructor() {
        inject(ViewContainerRef)
          .createComponent(Item);
      }
    }
    @Component({ selector: "tk-app", template: "<div list></div><span>after</span>", imports: [List] })
    class Listed {}
    const page = await serverPage(Listed);
    const item = page.querySelector("tk-item")!;
    const { app, warnings } = start(Listed, page);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(page.querySelector("tk-item"))
      .toBe(item);
    expect(page.querySelectorAll("tk-item"))
      .toHaveLength(1);
    expect(warnings)
      .toEqual([]);
    app.destroy();
  });

  test("adopts a <tk-container>: its own content, and the views its directives render", async () => {
    @Component({ selector: "tk-item", template: "<em>item</em>" })
    class Item {}
    @Directive({ selector: "[list]" })
    class List {
      static container: ViewContainerRef | undefined;
      constructor() {
        List.container = inject(ViewContainerRef);
        List.container.createComponent(Item);
      }
    }
    @Component({
      selector: "tk-app",
      template: "<tk-container list><span>own</span></tk-container><p>after</p>",
      imports: [List],
    })
    class Contained {}
    const page = await serverPage(Contained);
    const own = page.querySelector("span")!;
    const item = page.querySelector("tk-item")!;
    const after = page.querySelector("p")!;
    const { app, warnings } = start(Contained, page);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(warnings)
      .toEqual([]);
    expect([page.querySelector("span"), page.querySelector("tk-item"), page.querySelector("p")])
      .toEqual([own, item, after]);
    expect(page.querySelectorAll("tk-item"))
      .toHaveLength(1);
    // Once hydrated, the container places a new view after the one it adopted.
    List.container!.createComponent(Item);
    expect([...page.querySelector("tk-app")!.children].map((child) => child.localName))
      .toEqual(["span", "tk-item", "tk-item", "p"]);
    app.destroy();
  });

  test("ends past the timeout when the app does not settle", async () => {
    const page = await serverPage(Todos);
    vi.useFakeTimers();
    try {
      // A task that never ends, as a stream that stays open.
      const pending = new PendingTasks();
      const done = pending.add();
      const app = bootstrap(Todos, {
        providers: [
          provide(DOCUMENT, { useValue: page }),
          provide(PendingTasks, { useValue: pending }),
        ],
      });
      expect(hydrating(page))
        .toBe(true);
      vi.advanceTimersByTime(SWAP_TIMEOUT);
      expect(hydrating(page))
        .toBe(false);
      // Settling later ends nothing more: the app keeps the nodes it adopted.
      const title = page.querySelector("h1");
      done();
      await vi.runAllTimersAsync();
      expect(page.querySelector("h1"))
        .toBe(title);
      app.destroy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("bootstrap, when the browser's render does not match the server's", () => {
  /** Two roots for the same host: what the server renders, and what the browser does. */
  function roots(server: string, browser: string) {
    @Component({ selector: "tk-app", template: server })
    class OnServer {}
    @Component({ selector: "tk-app", template: browser })
    class InBrowser {}
    return { OnServer, InBrowser };
  }

  test.each([
    ["another static text", "<p>server</p>", "<p>browser</p>", "expected the text \"browser\""],
    ["another element", "<p>x</p>", "<div>x</div>", "expected <div> in <tk-app>, found <p>"],
    ["a node the browser does not render", "<p>a</p><p>b</p>", "<p>a</p>",
      "the server rendered <p> in <tk-app>, which the browser did not render"],
    ["a block the browser does not show", "@if (true) {<p>a</p>}", "<p>a</p>",
      "expected <p> in <tk-app>, found nothing"],
    ["a node where the browser shows a block", "<p>a</p>", "@if (true) {<p>a</p>}",
      "expected the start of a region in <tk-app>, found <p>"],
  ])("%s: renders the page again, swaps it in, and warns", async (_, server, browser, reason) => {
    const { OnServer, InBrowser } = roots(server, browser);
    const page = await serverPage(OnServer);
    const { app, warnings } = start(InBrowser, page);
    await vi.waitFor(() => expect(warnings.find((warning) => warning.startsWith("Hydration failed")))
      .toContain(reason));
    await vi.waitFor(() => expect(page.body.innerHTML)
      .toBe(`<tk-app>${browser.replace("@if (true) {<p>a</p>}", "<p>a</p><!---->")}</tk-app>`));
    expect(app.root.instance)
      .toBeInstanceOf(InBrowser);
    app.destroy();
  });

  test("a mismatch outside development mode starts again without a warning", async () => {
    const { OnServer, InBrowser } = roots("<p>server</p>", "<p>browser</p>");
    const page = await serverPage(OnServer);
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const app = bootstrap(InBrowser, {
      providers: [provide(DOCUMENT, { useValue: page }), provide(DEV_MODE, { useValue: false })],
    });
    await vi.waitFor(() => expect(page.body.innerHTML)
      .toBe("<tk-app><p>browser</p></tk-app>"));
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
    app.destroy();
  });

  test("an app destroyed before it starts again stays destroyed", async () => {
    const { OnServer, InBrowser } = roots("<p>server</p>", "<p>browser</p>");
    const page = await serverPage(OnServer);
    const { app, warnings } = start(InBrowser, page);
    app.destroy();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(warnings)
      .toEqual([]);
    expect(page.querySelector("tk-app")!.childNodes)
      .toHaveLength(0);
  });
});

describe("bootstrap, when a block differs from the server's", () => {
  /** Where the next app runs: its components read it when they are built. */
  let side: "server" | "browser" = "server";

  /** The server's page for `type`, then the app started on it in the browser. */
  async function hydrated<T extends object>(type: new () => T) {
    side = "server";
    const page = await serverPage(type);
    side = "browser";
    const nodes = [...page.querySelectorAll("h1, li, p, span")];
    return { page, nodes, ...start(type, page) };
  }

  /** The texts of the list's items, in the page's order. */
  const items = (page: Document): string[] =>
    [...page.querySelectorAll("li")].map((item) => item.textContent!);

  test("a list that grows while the page hydrates keeps its rows, and adds the new one", async () => {
    @Component({ selector: "tk-app", template: "<h1>List</h1><ul>@map items(); let item { <li>{{ item }}</li> }</ul>" })
    class Growing {
      readonly items = signal(["a", "b"]);
      constructor() {
        if (side === "browser") {
          const done = inject(PendingTasks)
            .add();
          setTimeout(() => {
            this.items.update((list) => [...list, "c"]);
            done();
          });
        }
      }
    }
    const { page, nodes, app, warnings } = await hydrated(Growing);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(items(page))
      .toEqual(["a", "b", "c"]);
    expect(nodes.every((node) => node.isConnected))
      .toBe(true);
    expect(warnings)
      .toEqual([]);
    app.destroy();
  });

  test("rows moved while the page hydrates keep the server's nodes", async () => {
    @Component({ selector: "tk-app", template: "<ul>@map items(); let item; track item { <li>{{ item }}</li> }</ul>" })
    class Reordered {
      readonly items = signal(["a", "b", "c"]);
      constructor() {
        if (side === "browser") {
          const done = inject(PendingTasks)
            .add();
          setTimeout(() => {
            this.items.set(["c", "a", "b"]);
            done();
          });
        }
      }
    }
    const { page, nodes, app, warnings } = await hydrated(Reordered);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(items(page))
      .toEqual(["c", "a", "b"]);
    const rows = [...page.querySelectorAll("li")];
    expect(rows.every((row) => nodes.includes(row)))
      .toBe(true);
    expect(warnings)
      .toEqual([]);
    app.destroy();
  });

  test("a block the browser renders otherwise is rendered again alone", async () => {
    @Component({
      selector: "tk-app",
      template: "<h1>Title</h1>@if (true) { @if (server) {<p>server</p>} @else {<b>browser</b>} }<span>end</span>",
    })
    class Differs {
      readonly server = side === "server";
    }
    const { page, nodes, app, warnings } = await hydrated(Differs);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(page.querySelector("b")?.textContent)
      .toBe("browser");
    expect(page.querySelector("p"))
      .toBeNull();
    // The title and the end are the server's nodes.
    expect([page.querySelector("h1"), page.querySelector("span")])
      .toEqual([nodes[0], nodes[2]]);
    expect(warnings)
      .toEqual([expect.stringContaining("Hydration rendered a block again: expected <b>")]);
    app.destroy();
  });

  test("a block rendered again outside development mode gives no warning", async () => {
    @Component({ selector: "tk-app", template: "@if (true) { @if (server) {<p>server</p>} @else {<b>browser</b>} }" })
    class Quiet {
      readonly server = side === "server";
    }
    side = "server";
    const page = await serverPage(Quiet);
    side = "browser";
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const app = bootstrap(Quiet, {
      providers: [provide(DOCUMENT, { useValue: page }), provide(DEV_MODE, { useValue: false })],
    });
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(page.querySelector("b")?.textContent)
      .toBe("browser");
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
    app.destroy();
  });

  test("a list the browser renders shorter loses the server's extra row only", async () => {
    @Component({ selector: "tk-app", template: "<ul>@map items(); let item { <li>{{ item }}</li> }</ul>" })
    class Shorter {
      readonly items = signal(side === "server" ? ["a", "b", "c"] : ["a", "b"]);
    }
    const { page, nodes, app, warnings } = await hydrated(Shorter);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(items(page))
      .toEqual(["a", "b"]);
    expect([...page.querySelectorAll("li")])
      .toEqual([nodes[0], nodes[1]]);
    expect(warnings)
      .toEqual([expect.stringContaining("Hydration rendered a block again: the server rendered")]);
    app.destroy();
  });
});

describe("a browser-only component", () => {
  /** Where the next app runs: the browser-only component counts its creations there. */
  const created: string[] = [];

  @Component({
    selector: "tk-map",
    template: "<canvas></canvas><slot></slot>",
    browserOnly: true,
  })
  class MapView {
    constructor() {
      created.push("map");
    }
  }

  @Component({
    selector: "tk-app",
    template: "<h1>Places</h1><tk-map class=\"wide\"><p>{{ caption }}</p></tk-map><span>end</span>",
    imports: [MapView],
  })
  class Places {
    readonly caption = "Rome";
  }

  test("is not created on a server: its element is empty and marked", async () => {
    created.length = 0;
    const { html } = await renderToString(Places, {
      document: parseHTML(appPage).document as unknown as Document,
    });
    expect(html)
      .toMatch(/<tk-map (tk-browser-only="" class="wide"|class="wide" tk-browser-only="")><\/tk-map>/);
    expect(created)
      .toEqual([]);
  });

  test("is created in the browser as the page hydrates, keeping the server's other nodes", async () => {
    const page = await serverPage(Places);
    const [title, end] = [page.querySelector("h1"), page.querySelector("span")];
    const map = page.querySelector("tk-map");
    created.length = 0;
    const { app, warnings } = start(Places, page);
    await vi.waitFor(() => expect(map!.querySelector("p")?.textContent)
      .toBe("Rome"));
    expect(created)
      .toEqual(["map"]);
    expect([page.querySelector("h1"), page.querySelector("tk-map"), page.querySelector("span")])
      .toEqual([title, map, end]);
    expect(map!.hasAttribute("tk-browser-only"))
      .toBe(false);
    expect(map!.querySelector("canvas"))
      .not.toBeNull();
    expect(warnings)
      .toEqual([]);
    app.destroy();
  });

  test("renders as usual without a server", () => {
    const page = document.implementation.createHTMLDocument("");
    page.body.innerHTML = "<tk-app></tk-app>";
    const { app } = start(Places, page);
    expect(page.querySelector("tk-map canvas"))
      .not.toBeNull();
    expect(page.querySelector("tk-map")!.hasAttribute("tk-browser-only"))
      .toBe(false);
    app.destroy();
  });
});

describe("a @browser block", () => {
  /** What the block's content created, per side. */
  const created: string[] = [];

  @Component({ selector: "tk-chart", template: "<canvas></canvas>" })
  class Chart {
    constructor() {
      created.push("chart");
    }
  }

  @Component({
    selector: "tk-app",
    template: "<h1>Sales</h1>@browser {<tk-chart></tk-chart>} @placeholder {<p>Loading the chart</p>}"
      + "<span>end</span>",
    imports: [Chart],
  })
  class Sales {}

  test("renders its placeholder on a server, without creating its content", async () => {
    created.length = 0;
    const { html } = await renderToString(Sales, {
      document: parseHTML(appPage).document as unknown as Document,
    });
    expect(html)
      .toContain("<p>Loading the chart</p>");
    expect(html)
      .not.toContain("tk-chart");
    expect(created)
      .toEqual([]);
  });

  test("replaces the placeholder in the browser, without a warning", async () => {
    const page = await serverPage(Sales);
    const [title, end] = [page.querySelector("h1"), page.querySelector("span")];
    created.length = 0;
    const { app, warnings } = start(Sales, page);
    await vi.waitFor(() => expect(hydrating(page))
      .toBe(false));
    expect(page.querySelector("p"))
      .toBeNull();
    expect(page.querySelector("tk-chart canvas"))
      .not.toBeNull();
    expect(created)
      .toEqual(["chart"]);
    expect([page.querySelector("h1"), page.querySelector("span")])
      .toEqual([title, end]);
    expect(warnings)
      .toEqual([]);
    app.destroy();
  });

  test("renders its content without a server", async () => {
    const page = document.implementation.createHTMLDocument("");
    page.body.innerHTML = "<tk-app></tk-app>";
    const { app } = start(Sales, page);
    await vi.waitFor(() => expect(page.querySelector("tk-chart"))
      .not.toBeNull());
    expect(page.querySelector("p"))
      .toBeNull();
    app.destroy();
  });
});
