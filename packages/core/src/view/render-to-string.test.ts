import { describe, expect, test, vi } from "vitest";
import { parseHTML } from "linkedom";
import { inject, InjectionToken, provide } from "../di/index.ts";
import { computed, signal } from "../signals/index.ts";
import { Component } from "./internal/authoring/decorators.ts";
import { Effects } from "./internal/authoring/effects.ts";
import { DEV_MODE, DEV_WARNING, RENDERER, TIMER_SCHEDULER } from "./internal/tokens.ts";
import { DomRenderer } from "./internal/renderer.ts";
import { Engine } from "./internal/engine.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { renderToString } from "./render-to-string.ts";
import { ServerResponse } from "./server-response.ts";
import { TRANSFER_STATE_ID, TransferState } from "./transfer-state.ts";
import { SERVER_RENDERED } from "./server-swap.ts";
import { EMPTY_TEXT, REGION_START, SLOT_END, SLOT_START, TEXT_SEPARATOR } from "./hydration-markers.ts";
import { bootstrap } from "./bootstrap.ts";
import { Some, type TimerScheduler } from "@tinker/functional";

/** A server's document for a request, parsed with linkedom from the app's page. */
function page(html: string): Document {
  return parseHTML(html).document as unknown as Document;
}

const appPage = "<!doctype html><html><head><title>Todos</title></head>"
  + "<body><tk-app></tk-app></body></html>";

@Component({ selector: "tk-item", template: "<li>{{ label }}</li>", styles: "li { color: red }" })
class Item {
  label = "item";
}

@Component({
  selector: "tk-app",
  template: "<h1>{{ title }}</h1><ul><tk-item></tk-item><tk-item></tk-item></ul>",
  imports: [Item],
})
class App {
  title = "Hello";
}

/** A component whose text arrives after `ms` milliseconds, as a data request does. */
function slowApp(ms: number) {
  @Component({ selector: "tk-app", template: "<p>{{ text() }}</p>" })
  class Slow {
    readonly text = signal("loading");

    constructor() {
      const done = inject(PendingTasks)
        .add();
      setTimeout(() => {
        this.text.set("loaded");
        done();
      }, ms);
    }
  }
  return Slow;
}

describe("renderToString, over a linkedom document", () => {
  test("renders the root into its host, and returns the document with its doctype", async () => {
    const { html, status, headers } = await renderToString(App, { document: page(appPage) });
    expect(html.startsWith("<!DOCTYPE html><html>"))
      .toBe(true);
    expect(html)
      .toContain("<title>Todos</title>");
    expect(html)
      .toContain("Hello</h1>");
    expect(html.match(/item<\/li>/g))
      .toHaveLength(2);
    expect(status)
      .toBe(200);
    expect(headers)
      .toEqual({});
  });

  test("puts each component's styles in the head once", async () => {
    const { html } = await renderToString(App, { document: page(appPage) });
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head.match(/<style/g))
      .toHaveLength(1);
    expect(head)
      .toContain("color: red");
  });

  test("gives the app its providers, as bootstrap does", async () => {
    const GREETING = new InjectionToken<string>("GREETING");
    @Component({ selector: "tk-app", template: "<p>{{ greeting }}</p>" })
    class Greeter {
      greeting = inject(GREETING);
    }
    const { html } = await renderToString(Greeter, {
      document: page(appPage),
      providers: [provide(GREETING, { useValue: "Bonjour" })],
    });
    expect(html)
      .toContain("Bonjour</p>");
  });

  test("returns a document with no doctype as it is", async () => {
    const document = page("<html><body><tk-app></tk-app></body></html>");
    const { html } = await renderToString(App, { document });
    expect(html.startsWith("<html>"))
      .toBe(true);
  });

  test("rejects when the page has no element for the root", async () => {
    const document = page("<!doctype html><html><body></body></html>");
    await expect(renderToString(App, { document }))
      .rejects.toThrow("No host element matches \"tk-app\"");
  });

  test("a view that throws keeps what it last rendered, and the page renders", async () => {
    @Component({ selector: "tk-card", template: "<p>{{ text() }}</p>" })
    class Card {
      private readonly failed = signal(false);
      readonly text = computed(() => {
        if (this.failed()) {
          throw new Error("The card could not be rendered");
        }
        return "card";
      });

      constructor() {
        const done = inject(PendingTasks)
          .add();
        setTimeout(() => {
          this.failed.set(true);
          done();
        });
      }
    }
    @Component({ selector: "tk-app", template: "<h1>Page</h1><tk-card></tk-card>", imports: [Card] })
    class App {}
    const errors = vi.spyOn(console, "error")
      .mockImplementation(() => undefined);

    const { html } = await renderToString(App, { document: page(appPage) });

    expect(html)
      .toContain("<h1>Page</h1>");
    expect(html)
      .toContain("<p>card</p>");
    expect(errors)
      .toHaveBeenCalledWith("Card failed to update, so it keeps what it last rendered: The card could not be rendered");
    errors.mockRestore();
  });

  test("rejects with the app's error, and destroys the app, when an effect throws", async () => {
    @Component({ selector: "tk-app", template: "<p>ok</p>" })
    class Broken {
      constructor() {
        inject(Effects)
          .create(() => {
            throw new Error("The page could not be rendered");
          });
      }
    }
    const destroy = vi.spyOn(Engine.prototype, "destroy");

    await expect(renderToString(Broken, { document: page(appPage) }))
      .rejects.toThrow("The page could not be rendered");
    expect(destroy)
      .toHaveBeenCalledOnce();
    destroy.mockRestore();
  });
});

describe("renderToString, waiting for pending work", () => {
  test("renders the page once the pending work is done, not its loading state", async () => {
    const { html } = await renderToString(slowApp(20), { document: page(appPage) });
    expect(html)
      .toContain("<p>loaded</p>");
  });

  test("past the timeout, renders the page as it is, and warns in development", async () => {
    const warnings: string[] = [];
    const { html } = await renderToString(slowApp(200), {
      document: page(appPage),
      timeout: 20,
      providers: [
        provide(DEV_MODE, { useValue: true }),
        provide(DEV_WARNING, { useValue: (message: string) => warnings.push(message) }),
      ],
    });
    expect(html)
      .toContain("<p>loading</p>");
    expect(warnings)
      .toHaveLength(1);
    expect(warnings[0])
      .toContain("still pending after 20 ms");
  });

  test("past the timeout outside development, renders the page as it is, without a warning", async () => {
    const warn = vi.fn();
    const { html } = await renderToString(slowApp(200), {
      document: page(appPage),
      timeout: 20,
      providers: [provide(DEV_MODE, { useValue: false }), provide(DEV_WARNING, { useValue: warn })],
    });
    expect(html)
      .toContain("<p>loading</p>");
    expect(warn).not.toHaveBeenCalled();
  });

  test("waits for its timeout with the app's TIMER_SCHEDULER", async () => {
    const scheduled: number[] = [];
    const timers: TimerScheduler = {
      schedule: (milliseconds, action) => {
        scheduled.push(milliseconds);
        queueMicrotask(action);
        return () => undefined;
      },
    };
    const { html } = await renderToString(slowApp(200), {
      document: page(appPage),
      timeout: 5_000,
      providers: [provide(TIMER_SCHEDULER, { useValue: timers })],
    });
    expect(scheduled)
      .toEqual([5_000]);
    expect(html)
      .toContain("<p>loading</p>");
  });
});

describe("renderToString, with the response the app sets", () => {
  test("returns the status and headers the app set on ServerResponse", async () => {
    @Component({ selector: "tk-app", template: "<p>moved</p>" })
    class Moved {
      constructor() {
        const response = inject(ServerResponse);
        response.setStatus(302);
        response.setHeader("Location", "/tinker/login");
      }
    }
    const { status, headers } = await renderToString(Moved, { document: page(appPage) });
    expect(status)
      .toBe(302);
    expect(headers)
      .toEqual({ Location: "/tinker/login" });
  });
});

describe("renderToString, with values the app hands to the browser", () => {
  test("writes them into the page as one escaped JSON script", async () => {
    @Component({ selector: "tk-app", template: "<p>ok</p>" })
    class Handing {
      constructor() {
        inject(TransferState)
          .set("GET /todos", [{ title: "</script>" }]);
      }
    }
    const document = page(appPage);
    const { html } = await renderToString(Handing, { document });
    expect(html)
      .toContain(`id="${TRANSFER_STATE_ID}"`);
    expect(html)
      .toContain("{\"GET /todos\":[{\"title\":\"\\u003c/script\\u003e\"}]}</script>");
    expect(TransferState.fromPage(document)
      .get("GET /todos"))
      .toEqual(Some.of([{ title: "</script>" }]));
  });

  test("marks the root's host as rendered on a server", async () => {
    const { html } = await renderToString(App, { document: page(appPage) });
    expect(html)
      .toContain(`<tk-app ${SERVER_RENDERED}`);
  });

  test("writes no script when the app hands over nothing", async () => {
    const { html } = await renderToString(App, { document: page(appPage) });
    expect(html)
      .not.toContain(TRANSFER_STATE_ID);
  });
});

describe("renderToString, with the marks hydration needs (#432)", () => {
  @Component({ selector: "tk-card", template: "<div><slot></slot></div>" })
  class Card {}

  @Component({
    selector: "tk-app",
    template: "<p>{{ name }}@if (late) { again }{{ empty }}</p><i>{{ name }}@let n = 1;{{ n }}</i>"
      + "<tk-card><b>hi</b></tk-card>",
    imports: [Card],
  })
  class Marked {
    name = "Ada";
    late = true;
    empty = "";
  }

  test("opens each block's region with a mark: what it shows sits before its anchor", async () => {
    const { html } = await renderToString(Marked, { document: page(appPage) });
    expect(html)
      .toContain(`<p>Ada<!--${REGION_START}--> again <!---->`);
  });

  test("puts a separator between adjacent texts, and a mark where a text is empty", async () => {
    const { html } = await renderToString(Marked, { document: page(appPage) });
    // A @let renders nothing: the texts on both sides of it are next to each other.
    expect(html)
      .toContain(`<i>Ada<!--${TEXT_SEPARATOR}-->1</i>`);
    // The empty text follows the block's anchor, not a text: it gets its mark, no separator.
    expect(html)
      .toContain(`<!----><!--${EMPTY_TEXT}--></p>`);
  });

  test("marks the content each <slot> shows", async () => {
    const { html } = await renderToString(Marked, { document: page(appPage) });
    expect(html)
      .toContain(`<div><!--${SLOT_START}--><b>hi</b><!--${SLOT_END}--></div>`);
  });

  test("an app's own renderer gets no region marks: its page is swapped, not hydrated", async () => {
    const document = page(appPage);
    const { html } = await renderToString(Marked, {
      document,
      providers: [provide(RENDERER, { useValue: new DomRenderer(document) })],
    });
    expect(html)
      .not.toContain(`<!--${REGION_START}-->`);
  });

  test("a render in the browser marks nothing", async () => {
    document.body.innerHTML = "<tk-app></tk-app>";
    const app = bootstrap(Marked);
    const host = document.querySelector("tk-app")!;
    expect(host.innerHTML)
      .not.toContain("<!--tk");
    expect(host.querySelector("div")!.innerHTML)
      .toBe("<b>hi</b>");
    app.destroy();
  });
});
