import { expect, test } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import { PLATFORM_LOCATION } from "../location/platform-location.ts";
import { NEXT_RENDER_HOOKS } from "../state/scroll-restoration.ts";
import { fakeNextRenderHooks, type FakeNextRenderHooks } from "../state/next-render-hooks.fake.ts";
import { VIEWPORT, type Viewport } from "../state/viewport.ts";
import { memoryLocation, type MemoryLocation } from "../testing/harness.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";

class Page {}

const ROUTES: Route[] = [
  { path: "", component: Page },
  { path: "a", component: Page },
  { path: "b", component: Page },
];

/** A router with a fake viewport (whose `y` the test sets), a memory location and a fake render. */
function createRouter(): {
  router: Router;
  view: { y: number };
  memory: MemoryLocation;
  render: FakeNextRenderHooks["render"];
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
  const renders = fakeNextRenderHooks();
  const { injector, destroy } = Injector.create({
    providers: [
      provide(PLATFORM_LOCATION, { useValue: memory }),
      provide(VIEWPORT, { useValue: fake }),
      provide(NEXT_RENDER_HOOKS, { useValue: renders.hooks }),
      ...provideRouter(ROUTES),
    ],
  });
  return {
    router: runInInjectionContext(injector, () => inject(Router)),
    view,
    memory,
    render: renders.render,
    destroy,
  };
}

/** The path to the top-level route `segment`. */
function at(segment: string) {
  return makeAppPath(segment === "" ? [] : [{ kind: "segment", value: segment }], {}, undefined);
}

test("a navigation to another page goes to the top, once the page has rendered", async () => {
  const { router, view, render, destroy } = createRouter();
  await router.navigate(at("a"));
  render();
  view.y = 300;
  await router.navigate(at("b"));
  expect(view.y)
    .toBe(300);
  render();
  expect(view.y)
    .toBe(0);
  destroy();
});

test("a back move returns to the position the entry was left at, after the render", async () => {
  const { router, view, memory, render, destroy } = createRouter();
  await router.navigate(at("a"));
  render();
  view.y = 300;
  await router.navigate(at("b"));
  render();
  view.y = 120;
  memory.back();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(router.url()
    .format())
    .toBe("/a");
  render();
  expect(view.y)
    .toBe(300);
  destroy();
});

test("a newer navigation cancels the scroll of an older one that has not rendered", async () => {
  const { router, view, render, destroy } = createRouter();
  await router.navigate(at("a"));
  render();
  view.y = 300;
  await router.navigate(at("b"));
  await router.navigate(at(""));
  render();
  expect(view.y)
    .toBe(0);
  destroy();
});

test("the navigation the app starts with neither reads nor moves the scroll", async () => {
  const reads: number[] = [];
  const view = { y: 450 };
  const fake: Viewport = {
    scrollY: () => {
      reads.push(view.y);
      return view.y;
    },
    scrollTo: (y) => {
      view.y = y;
    },
  };
  const renders = fakeNextRenderHooks();
  const { injector, destroy } = Injector.create({
    providers: [
      provide(PLATFORM_LOCATION, { useValue: memoryLocation("/a") }),
      provide(VIEWPORT, { useValue: fake }),
      provide(NEXT_RENDER_HOOKS, { useValue: renders.hooks }),
      ...provideRouter(ROUTES),
    ],
  });
  const router = runInInjectionContext(injector, () => inject(Router));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(router.url()
    .format())
    .toBe("/a");
  renders.render();
  expect(view.y)
    .toBe(450);
  expect(reads)
    .toEqual([]);
  // The next navigation saves the start's position, and a back move returns to it.
  await router.navigate(at("b"));
  renders.render();
  expect(view.y)
    .toBe(0);
  destroy();
});

test("a back move to the entry the app started on returns to where it was left", async () => {
  const { router, view, memory, render, destroy } = createRouter();
  await new Promise((resolve) => setTimeout(resolve, 0));
  view.y = 200;
  await router.navigate(at("a"));
  render();
  expect(view.y)
    .toBe(0);
  memory.back();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(router.url()
    .format())
    .toBe("/");
  render();
  expect(view.y)
    .toBe(200);
  destroy();
});
