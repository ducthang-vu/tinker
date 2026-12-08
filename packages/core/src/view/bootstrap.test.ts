import { afterEach, describe, expect, test, vi } from "vitest";
import { messageOf, tick } from "./internal/test-support.ts";
import { inject, InjectionToken, provide } from "../di/index.ts";
import { Component } from "./internal/authoring/decorators.ts";
import { bootstrap } from "./bootstrap.ts";
import { DEV_MODE } from "./internal/tokens.ts";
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
    const app = bootstrap(Checked, {
      host: document.createElement("section"),
      providers: [provide(DEV_MODE, { useValue: true })],
      onWarning: (message) => seen.push(message),
    });
    await tick();
    expect(seen)
      .toEqual(["The template reads \"tittle\", which Checked does not have"]);
    expect(warn)
      .not.toHaveBeenCalled();
    app.destroy();
    warn.mockRestore();
  });

  test("without onWarning, a development warning goes to console.warn", async () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const app = bootstrap(Checked, {
      host: document.createElement("section"),
      providers: [provide(DEV_MODE, { useValue: true })],
    });
    await tick();
    expect(warn)
      .toHaveBeenCalledWith("The template reads \"tittle\", which Checked does not have");
    app.destroy();
    warn.mockRestore();
  });

  test("onWarning works without other providers", async () => {
    const seen: string[] = [];
    const app = bootstrap(Checked, { host: document.createElement("section"), onWarning: (message) => seen.push(message) });
    await tick();
    expect(seen)
      .toEqual([]);
    app.destroy();
  });
});

describe("the development warning of a signal", () => {
  const dev = globalThis as { __TINKER_DEV__?: boolean };
  afterEach(() => {
    delete dev.__TINKER_DEV__;
    vi.restoreAllMocks();
  });

  test("goes to onWarning while the app runs, and to the console after it is destroyed", async () => {
    dev.__TINKER_DEV__ = true;
    const onWarning = vi.fn();
    const consoleWarn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const host = document.createElement("section");
    const app = bootstrap(App, {
      host,
      providers: [provide(TITLE, { useValue: "hello" })],
      onWarning,
    });
    await tick();

    const items = [1];
    const list = signal(items);
    list.set(items);
    expect(onWarning)
      .toHaveBeenCalledTimes(1);
    expect(onWarning.mock.calls[0]![0])
      .toContain("A signal was set to the object it already holds");

    app.destroy();
    const other = [1];
    const after = signal(other);
    after.set(other);
    expect(onWarning)
      .toHaveBeenCalledTimes(1);
    expect(consoleWarn)
      .toHaveBeenCalledTimes(1);
  });
});
