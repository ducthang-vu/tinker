import { describe, expect, test, vi } from "vitest";
import { messageOf, tick } from "./internal/test-support.ts";
import { inject, InjectionToken, provide } from "../di/index.ts";
import { Component } from "./internal/authoring/decorators.ts";
import { bootstrap } from "./bootstrap.ts";
import { DEV_MODE, DOCUMENT, RENDERER, TIMER_SCHEDULER } from "./internal/tokens.ts";
import { DomRenderer } from "./internal/renderer.ts";
import { TRANSFER_STATE_ID, TransferState } from "./transfer-state.ts";
import { SERVER_RENDERED, SWAP_TIMEOUT } from "./server-swap.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { getOrElse, type TimerScheduler } from "@tinker/functional";
import { signal } from "../signals/index.ts";

const TITLE = new InjectionToken<string>("TITLE");

@Component({ selector: "tk-app", template: "<p>{{ title }}</p>" })
class App {
  readonly title = inject(TITLE);
}

describe("bootstrap", () => {
  test("renders the root into the given host, and returns an AppRef with the root", async () => {
    const host = document.createElement("section");
    const app = bootstrap(App, {
      host,
      providers: [provide(TITLE, { useValue: "hello" })],
    });
    await tick();
    expect(app.destroy)
      .toBeTypeOf("function");
    expect(app.root.instance)
      .toBeInstanceOf(App);
    expect(host.textContent)
      .toBe("hello");
  });

  test("without a host, renders into the page element that matches the root's selector", async () => {
    document.body.innerHTML = "<tk-app></tk-app>";
    const app = bootstrap(App, { providers: [provide(TITLE, { useValue: "page" })] });
    await tick();
    expect(document.querySelector("tk-app")!.textContent)
      .toBe("page");
    app.destroy();
    document.body.innerHTML = "";
  });

  test("without a host and no matching element, it fails, naming the selector", () => {
    document.body.innerHTML = "";
    expect(() => bootstrap(App, { providers: [provide(TITLE, { useValue: "x" })] }))
      .toThrow("No host element matches \"tk-app\" for App");
  });

  test("destroy removes the root from its host, and is harmless when repeated", async () => {
    const host = document.createElement("section");
    const app = bootstrap(App, {
      host,
      providers: [provide(TITLE, { useValue: "bye" })],
    });
    app.destroy();
    await tick();
    expect(host.innerHTML)
      .toBe("");
    expect(() => app.destroy())
      .not.toThrow();
  });

  test("each bootstrap is its own app, with its own providers", async () => {
    const first = bootstrap(App, {
      host: document.createElement("div"),
      providers: [provide(TITLE, { useValue: "one" })],
    });
    const second = bootstrap(App, {
      host: document.createElement("div"),
      providers: [provide(TITLE, { useValue: "two" })],
    });
    await tick();
    expect(first.root.host.nativeElement.textContent)
      .toBe("one");
    expect(second.root.host.nativeElement.textContent)
      .toBe("two");
  });
});

describe("onWarning", () => {
  @Component({ selector: "tk-checked-app", template: "<p>{{ tittle }}</p>" })
  class Checked {}

  test("in development mode, a warning goes to onWarning, not to console.warn", async () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const seen: string[] = [];
    bootstrap(Checked, {
      host: document.createElement("section"),
      providers: [provide(DEV_MODE, { useValue: true })],
      onWarning: (message) => seen.push(message),
    });
    await tick();
    expect(seen)
      .toEqual(["The template reads \"tittle\", which Checked does not have"]);
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test("without onWarning, a development warning goes to console.warn", async () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    bootstrap(Checked, {
      host: document.createElement("section"),
      providers: [provide(DEV_MODE, { useValue: true })],
    });
    await tick();
    expect(warn)
      .toHaveBeenCalledWith("The template reads \"tittle\", which Checked does not have");
    warn.mockRestore();
  });

  test("a signal's development warning goes to onWarning, and to console.warn after the app is destroyed", () => {
    const dev = globalThis as { __TINKER_DEV__?: boolean };
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const seen: string[] = [];
    dev.__TINKER_DEV__ = true;
    try {
      const app = bootstrap(Checked, {
        host: document.createElement("section"),
        onWarning: (message) => seen.push(message),
      });
      const list = signal<number[]>([1]);
      list.set(list());
      expect(seen)
        .toHaveLength(1);
      expect(warn)
        .not.toHaveBeenCalled();
      app.destroy();
      const other = signal<number[]>([2]);
      other.set(other());
      expect(warn)
        .toHaveBeenCalledTimes(1);
    } finally {
      delete dev.__TINKER_DEV__;
      warn.mockRestore();
    }
  });

  test("with two apps, a signal's warning goes to the newer app until it is destroyed, whichever app is destroyed first", () => {
    const dev = globalThis as { __TINKER_DEV__?: boolean };
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const first: string[] = [];
    const second: string[] = [];
    dev.__TINKER_DEV__ = true;
    try {
      const older = bootstrap(Checked, {
        host: document.createElement("section"),
        onWarning: (message) => first.push(message),
      });
      const newer = bootstrap(Checked, {
        host: document.createElement("section"),
        onWarning: (message) => second.push(message),
      });
      older.destroy();
      const list = signal<number[]>([1]);
      list.set(list());
      expect(second)
        .toHaveLength(1);
      expect(first)
        .toHaveLength(0);
      newer.destroy();
      const other = signal<number[]>([2]);
      other.set(other());
      expect(warn)
        .toHaveBeenCalledTimes(1);
    } finally {
      delete dev.__TINKER_DEV__;
      warn.mockRestore();
    }
  });

  test("onWarning works without other providers", async () => {
    const seen: string[] = [];
    bootstrap(Checked, { host: document.createElement("section"), onWarning: (message) => seen.push(message) });
    await tick();
    expect(seen)
      .toEqual([]);
  });
});

describe("bootstrap, with values a server render handed over", () => {
  test("reads them from the page, and clears them once the first render has settled", async () => {
    const page = document.implementation.createHTMLDocument("");
    page.body.innerHTML = `<tk-app></tk-app><script type="application/json" id="${TRANSFER_STATE_ID}">`
      + "{\"GET /todos\":[1]}</script>";
    let state: TransferState | undefined;
    @Component({ selector: "tk-app", template: "<p>{{ seen }}</p>" })
    class Reading {
      readonly seen = JSON.stringify(getOrElse(inject(TransferState)
        .get("GET /todos"), null));

      constructor() {
        state = inject(TransferState);
      }
    }
    const app = bootstrap(Reading, { providers: [provide(DOCUMENT, { useValue: page })] });
    expect(app.root.instance.seen)
      .toBe("[1]");
    await vi.waitFor(() => expect(state?.empty())
      .toBe(true));
    app.destroy();
  });
});

describe("bootstrap, over a page rendered on a server", () => {
  @Component({ selector: "tk-app", template: "<p>app</p>" })
  class Swapped {}

  /** A page whose host holds the server's HTML, marked as rendered on a server. */
  function serverPage(): Document {
    const page = document.implementation.createHTMLDocument("");
    page.body.innerHTML = `<tk-app ${SERVER_RENDERED}><p>server</p></tk-app>`;
    return page;
  }

  /** The providers of an app with its own renderer: its page is swapped, not hydrated. */
  function swapping(page: Document) {
    return [
      provide(DOCUMENT, { useValue: page }),
      provide(RENDERER, { useFactory: () => new DomRenderer(page) }),
    ];
  }

  test("keeps the server's page on screen, and swaps it for the app once the app has settled", async () => {
    const page = serverPage();
    const app = bootstrap(Swapped, { providers: swapping(page) });
    expect(page.body.innerHTML)
      .toBe("<tk-app><p>server</p></tk-app><tk-app hidden=\"\"><p>app</p></tk-app>");
    await vi.waitFor(() => expect(page.body.innerHTML)
      .toBe("<tk-app><p>app</p></tk-app>"));
    app.destroy();
  });

  test("swaps past the timeout when the app does not settle", async () => {
    vi.useFakeTimers();
    try {
      const page = serverPage();
      // A task that never ends, as a stream that stays open.
      const pending = new PendingTasks();
      pending.add();
      const app = bootstrap(Swapped, {
        providers: [...swapping(page), provide(PendingTasks, { useValue: pending })],
      });
      vi.advanceTimersByTime(SWAP_TIMEOUT);
      expect(page.body.innerHTML)
        .toBe("<tk-app><p>app</p></tk-app>");
      app.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  test("swaps when the app's TIMER_SCHEDULER passes the timeout", () => {
    const waiting: { milliseconds: number; action: () => void }[] = [];
    const timers: TimerScheduler = {
      schedule: (milliseconds, action) => {
        waiting.push({ milliseconds, action });
        return () => undefined;
      },
    };
    const page = serverPage();
    // A task that never ends, as a stream that stays open.
    const pending = new PendingTasks();
    pending.add();
    const app = bootstrap(Swapped, {
      providers: [
        ...swapping(page),
        provide(PendingTasks, { useValue: pending }),
        provide(TIMER_SCHEDULER, { useValue: timers }),
      ],
    });
    expect(waiting.map((wait) => wait.milliseconds))
      .toEqual([SWAP_TIMEOUT]);
    expect(page.body.innerHTML)
      .toContain("hidden");
    waiting[0]?.action();
    expect(page.body.innerHTML)
      .toBe("<tk-app><p>app</p></tk-app>");
    app.destroy();
  });

  test("leaves the server's page when the root cannot start", () => {
    @Component({ selector: "tk-app", template: "<p>{{ missing }}</p>" })
    class Broken {
      readonly missing = inject(TITLE);
    }
    const page = serverPage();
    expect(() => bootstrap(Broken, { providers: [provide(DOCUMENT, { useValue: page })] }))
      .toThrow();
    expect(page.body.querySelector("tk-app:not([hidden]) p")?.textContent)
      .toBe("server");
  });
});
