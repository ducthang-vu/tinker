import { expect, test, vi } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import { PLATFORM_LOCATION } from "../location/platform-location.ts";
import { VIEWPORT, type Viewport } from "../state/viewport.ts";
import { memoryLocation, type MemoryLocation } from "../../testing.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";

class Page {}

const ROUTES: Route[] = [
  { path: "", component: Page },
  { path: "a", component: Page },
  { path: "b", component: Page },
];

/** A router over the routes, with a fake viewport whose `y` the test sets. */
function createRouter(): {
  router: Router;
  view: { y: number };
  memory: MemoryLocation;
  destroy: () => void;
} {
  const view = { y: 0 };
  const fake: Viewport = {
    scrollY: () => view.y,
    scrollTo: (y) => {
      view.y = y;
    },
  };
  const memory = memoryLocation("/");
  const { injector, destroy } = Injector.create({
    providers: [
      provide(PLATFORM_LOCATION, { useValue: memory }),
      provide(VIEWPORT, { useValue: fake }),
      ...provideRouter(ROUTES),
    ],
  });
  return {
    router: runInInjectionContext(injector, () => inject(Router)),
    view,
    memory,
    destroy,
  };
}

/** The path to the top-level route `segment`. */
function at(segment: string) {
  return makeAppPath(segment === "" ? [] : [{ kind: "segment", value: segment }], {}, undefined);
}

test("a navigation to another page goes to the top of the page", async () => {
  const { router, view, destroy } = createRouter();
  await router.navigate(at("a"));
  view.y = 300;
  await router.navigate(at("b"));
  expect(view.y)
    .toBe(0);
  destroy();
});

test("a back move returns to the position the entry was left at", async () => {
  const { router, view, memory, destroy } = createRouter();
  await router.navigate(at("a"));
  view.y = 300;
  await router.navigate(at("b"));
  view.y = 120;
  memory.back();
  await vi.waitFor(() => expect(router.url()
    .format())
    .toBe("/a"));
  expect(view.y)
    .toBe(300);
  destroy();
});

test("a forward move returns to the position of the entry it lands on", async () => {
  const { router, view, memory, destroy } = createRouter();
  await router.navigate(at("a"));
  view.y = 300;
  await router.navigate(at("b"));
  view.y = 120;
  memory.back();
  await vi.waitFor(() => expect(router.url()
    .format())
    .toBe("/a"));
  view.y = 40;
  memory.forward();
  await vi.waitFor(() => expect(router.url()
    .format())
    .toBe("/b"));
  expect(view.y)
    .toBe(120);
  destroy();
});
