import { expect, test } from "vitest";
import { DOCUMENT, Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import { PLATFORM_LOCATION, REQUEST_URL, ServerPlatformLocation } from "../location/platform-location.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";
import { NEXT_RENDER_HOOKS } from "../state/scroll-restoration.ts";
import { immediateNextRenderHooks } from "../state/next-render-hooks.fake.ts";

class Page {}

/** A path with the given segments. */
function at(...segments: string[]) {
  return makeAppPath(segments.map((value) => ({ kind: "segment" as const, value })), {}, undefined);
}

/** A page whose `<base>` is "/tinker/", the folder the app is served under. */
function page(): Document {
  const doc = document.implementation.createHTMLDocument("");
  const base = doc.createElement("base");
  base.setAttribute("href", "/tinker/");
  doc.head.append(base);
  return doc;
}

/** The routes: a page, and an old path that redirects to it. */
const routes: Route[] = [
  { path: "todos", component: Page },
  { path: "old", redirect: () => at("todos") },
];

/**
 * A router as a server builds it for a request at `url`: no WINDOW, the server location. The
 * engine provides the render hooks; on this bare injector, the fake stands in for it.
 */
function serverRouter(url: string) {
  const { injector, destroy } = Injector.create({
    providers: [
      provide(NEXT_RENDER_HOOKS, { useValue: immediateNextRenderHooks }),
      provide(DOCUMENT, { useValue: page() }),
      provide(REQUEST_URL, { useValue: url }),
      provide(PLATFORM_LOCATION, { useClass: ServerPlatformLocation }),
      ...provideRouter(routes),
    ],
  });
  return runInInjectionContext(injector, () => ({
    router: inject(Router),
    location: inject(PLATFORM_LOCATION) as ServerPlatformLocation,
    destroy,
  }));
}

test("a router on the server matches the request's URL, under the page's folder", async () => {
  const { router, location, destroy } = serverRouter("/tinker/todos");
  await expect.poll(() => router.isNavigating())
    .toBe(false);
  expect(router.url()
    .format())
    .toBe("/todos");
  expect(location.redirect())
    .toBeUndefined();
  destroy();
});

test("a redirect while the server renders is recorded, for the server to answer with", async () => {
  const { router, location, destroy } = serverRouter("/tinker/old");
  await expect.poll(() => router.isNavigating())
    .toBe(false);
  expect(router.url()
    .format())
    .toBe("/todos");
  expect(location.redirect())
    .toBe("/tinker/todos");
  destroy();
});
