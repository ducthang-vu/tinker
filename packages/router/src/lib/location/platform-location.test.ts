import { expect, test } from "vitest";
import { DOCUMENT, inject, Injector, provide, runInInjectionContext, WINDOW } from "@tinker/core";
import {
  appBase,
  baseFolderWarning,
  BrowserPlatformLocation,
  REQUEST_URL,
  ServerPlatformLocation,
  toAppPath,
} from "./platform-location.ts";

/** The browser platform, built by an injector that provides the page as DOCUMENT. */
function browserPlatform(): BrowserPlatformLocation {
  const { injector } = Injector.create({
    providers: [
      BrowserPlatformLocation,
      provide(DOCUMENT, { useValue: document }),
      provide(WINDOW, { useValue: window }),
    ],
  });
  return runInInjectionContext(injector, () => inject(BrowserPlatformLocation));
}

const browserPlatformLocation = browserPlatform();

test("the browser implementation reads and writes the address bar", () => {
  browserPlatformLocation.push("/todos/7?tab=done#top", { scroll: 3 });
  expect(browserPlatformLocation.url())
    .toBe("/todos/7?tab=done#top");
  expect(browserPlatformLocation.state())
    .toEqual({ scroll: 3 });
  browserPlatformLocation.replace("/todos", null);
  expect(browserPlatformLocation.url())
    .toBe("/todos");
  expect(browserPlatformLocation.state())
    .toBeNull();
});

test("onPop calls the listener on popstate, until it is stopped", () => {
  let calls = 0;
  const stop = browserPlatformLocation.onPop(() => {
    calls++;
  });
  window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
  expect(calls)
    .toBe(1);
  stop();
  window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
  expect(calls)
    .toBe(1);
});

test("under the folder named by the page's <base>, the app sees paths without it", () => {
  const base = document.createElement("base");
  base.href = "/tinker/";
  document.head.append(base);
  try {
    window.history.replaceState(null, "", "/tinker/api?x=1");
    expect(browserPlatformLocation.url())
      .toBe("/api?x=1");
    browserPlatformLocation.push("/todos", null);
    expect(window.location.pathname)
      .toBe("/tinker/todos");
    expect(browserPlatformLocation.href?.("/api"))
      .toBe("/tinker/api");
  } finally {
    base.remove();
    window.history.replaceState(null, "", "/");
  }
});

test("a <base> without a trailing slash still names a folder", () => {
  const base = document.createElement("base");
  base.href = "/tinker";
  document.head.append(base);
  try {
    window.history.replaceState(null, "", "/tinker/api");
    expect(browserPlatformLocation.url())
      .toBe("/api");
  } finally {
    base.remove();
    window.history.replaceState(null, "", "/");
  }
});

test("the folder's own URL, with no trailing slash, is the root, and a URL outside it is kept", () => {
  expect(toAppPath("/tinker/", "/tinker"))
    .toBe("/");
  expect(toAppPath("/tinker/", "/other/page"))
    .toBe("/other/page");
});

test("a page whose <base> is not the build's folder is warned about", () => {
  expect(baseFolderWarning("/tinker/", "/", false))
    .toBe("The build serves the app under \"/tinker/\", but it has no <base> element, so the app's links and history point at another folder. Put <base href=\"/tinker/\" /> first in the page's <head> (tinkerConfig() does it).");
  expect(baseFolderWarning("/tinker", "/other/", true))
    .toContain("but its <base> gives \"/other/\"");
});

test("a page whose <base> is the build's folder, or a build with no absolute folder, is not", () => {
  expect(baseFolderWarning("/tinker/", "/tinker/", true))
    .toBeUndefined();
  expect(baseFolderWarning("/", "/", false))
    .toBeUndefined();
  expect(baseFolderWarning("./", "/", false))
    .toBeUndefined();
  expect(baseFolderWarning(undefined, "/", false))
    .toBeUndefined();
});

/** The server platform for a request at `url`, with `page` as the app's document when given. */
function serverPlatform(url: string, page?: Document): ServerPlatformLocation {
  const { injector } = Injector.create({
    providers: [
      ServerPlatformLocation,
      provide(REQUEST_URL, { useValue: url }),
      ...(page === undefined ? [] : [provide(DOCUMENT, { useValue: page })]),
    ],
  });
  return runInInjectionContext(injector, () => inject(ServerPlatformLocation));
}

/** A page whose `<base>` has `href`. */
function pageWithBase(href: string): Document {
  const page = document.implementation.createHTMLDocument("");
  const base = page.createElement("base");
  base.setAttribute("href", href);
  page.head.append(base);
  return page;
}

/** A page as linkedom gives it: its `<base>` has the attribute, but no resolved `href`. */
function serverDomPage(attribute: string | null): Document {
  const base = { getAttribute: () => attribute };
  return { querySelector: () => base } as unknown as Document;
}

test("the server implementation starts at the request's URL, under the page's folder", () => {
  const server = serverPlatform("https://app.test/tinker/todos/7?tab=done", pageWithBase("/tinker/"));
  expect(server.url())
    .toBe("/todos/7?tab=done");
  expect(server.state())
    .toBeNull();
  expect(server.href("/api"))
    .toBe("/tinker/api");
  expect(server.redirect())
    .toBeUndefined();
});

test("the server implementation, without a DOCUMENT, serves the app at the root", () => {
  const server = serverPlatform("/todos");
  expect(server.url())
    .toBe("/todos");
  expect(server.href("/api"))
    .toBe("/api");
});

test("a navigation on the server moves the URL, and redirect() gives where the app moved", () => {
  const server = serverPlatform("/tinker/todos", pageWithBase("/tinker/"));
  server.push("/login", { from: "todos" });
  expect(server.url())
    .toBe("/login");
  expect(server.state())
    .toEqual({ from: "todos" });
  expect(server.redirect())
    .toBe("/tinker/login");
  server.replace("/todos", null);
  expect(server.redirect())
    .toBeUndefined();
});

test("nothing goes back or forward on the server", () => {
  const stop = serverPlatform("/")
    .onPop();
  expect(stop())
    .toBeUndefined();
});

test("appBase reads the attribute of a <base> that has no resolved href, as on a server", () => {
  expect(appBase(serverDomPage("/tinker")))
    .toBe("/tinker/");
  expect(appBase(serverDomPage(null)))
    .toBe("/");
});
