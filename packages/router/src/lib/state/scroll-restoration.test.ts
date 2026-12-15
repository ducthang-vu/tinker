import { expect, test } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { Location } from "../location/location.ts";
import { PLATFORM_LOCATION } from "../location/platform-location.ts";
import { memoryLocation } from "../testing/harness.ts";
import { fakeNextRenderHooks } from "./next-render-hooks.fake.ts";
import { NEXT_RENDER_HOOKS, ScrollRestoration } from "./scroll-restoration.ts";
import { VIEWPORT, type Viewport } from "./viewport.ts";

/** A scroll service over a fake viewport and a fake render source, with the memory location. */
function createScroll() {
  const view = { y: 0 };
  const fake: Viewport = {
    scrollY: () => view.y,
    scrollTo: (y) => {
      view.y = y;
    },
  };
  const renders = fakeNextRenderHooks();
  const memory = memoryLocation("/");
  const { injector, destroy } = Injector.create({
    providers: [
      provide(PLATFORM_LOCATION, { useValue: memory }),
      provide(Location, { useClass: Location }),
      provide(VIEWPORT, { useValue: fake }),
      provide(NEXT_RENDER_HOOKS, { useValue: renders.hooks }),
      provide(ScrollRestoration, { useClass: ScrollRestoration }),
    ],
  });
  const scroll = runInInjectionContext(injector, () => inject(ScrollRestoration));
  const location = runInInjectionContext(injector, () => inject(Location));
  return { scroll, view, location, memory, render: renders.render, destroy };
}

test("a push restores to the top, only once the page has rendered", () => {
  const { scroll, view, render, destroy } = createScroll();
  view.y = 240;
  scroll.restore("push");
  expect(view.y)
    .toBe(240);
  render();
  expect(view.y)
    .toBe(0);
  destroy();
});

test("a pop restores to the position saved for the entry it lands on", () => {
  const { scroll, view, location, memory, render, destroy } = createScroll();
  view.y = 300;
  scroll.save();
  location.go("/b");
  memory.back();
  location.replace("/");
  scroll.restore("pop");
  render();
  expect(view.y)
    .toBe(300);
  destroy();
});

test("a pop to an entry with no saved position goes to the top", () => {
  const { scroll, view, render, destroy } = createScroll();
  view.y = 90;
  scroll.restore("pop");
  render();
  expect(view.y)
    .toBe(0);
  destroy();
});

test("cancelPending stops a scroll that has not rendered", () => {
  const { scroll, view, render, destroy } = createScroll();
  view.y = 240;
  scroll.restore("push");
  scroll.cancelPending();
  render();
  expect(view.y)
    .toBe(240);
  destroy();
});

test("a new restore replaces a scroll that has not rendered yet", () => {
  const { scroll, view, render, destroy } = createScroll();
  view.y = 240;
  scroll.restore("push");
  scroll.restore("pop");
  render();
  expect(view.y)
    .toBe(0);
  destroy();
});
