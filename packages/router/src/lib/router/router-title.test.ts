import { expect, test, vi } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";
import { Title } from "../state/title.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";

class Page {}

/** A home route, a titled page whose empty child has no title, and an untitled route. */
function routes(): Route[] {
  return [
    { path: "", component: Page, title: "Home" },
    {
      path: "todos",
      component: Page,
      title: "Todos",
      loadChildren: () => Promise.resolve([
        { path: "", component: Page },
        { path: ":id", component: Page, title: "Todo" },
      ]),
    },
    { path: "plain", component: Page },
  ];
}

/** A router over the routes, with a Title whose `set` is a spy. The fake is listed first. */
function createRouter(): { router: Router; set: ReturnType<typeof vi.fn>; destroy: () => void } {
  window.history.replaceState(null, "", "/");
  const set = vi.fn();
  class SpyTitle extends Title {
    override set(value: string): void {
      set(value);
    }
  }
  const { injector, destroy } = Injector.create({
    providers: [provide(Title, { useClass: SpyTitle }), ...testRouterProviders(routes())],
  });
  return { router: runInInjectionContext(injector, () => inject(Router)), set, destroy };
}

/** A path with the given segments. */
function at(...segments: string[]) {
  return makeAppPath(segments.map((value) => ({ kind: "segment" as const, value })), {}, undefined);
}

test("a committed navigation sets the title of its route", async () => {
  const { router, set, destroy } = createRouter();
  await router.navigate(at("todos"));
  expect(set)
    .toHaveBeenLastCalledWith("Todos");
  destroy();
});

test("the deepest titled route of the navigation gives the title", async () => {
  const { router, set, destroy } = createRouter();
  await router.navigate(at("todos", "7"));
  expect(set)
    .toHaveBeenLastCalledWith("Todo");
  destroy();
});

test("a navigation whose routes have no title leaves the title as it was", async () => {
  const { router, set, destroy } = createRouter();
  await router.navigate(at("todos"));
  set.mockClear();
  await router.navigate(at("plain"));
  expect(set).not.toHaveBeenCalled();
  destroy();
});

test("a rejected navigation does not set the title", async () => {
  const { router, set, destroy } = createRouter();
  await router.navigate(at("plain"));
  set.mockClear();
  await router.navigate(at("no-such-route"));
  expect(set).not.toHaveBeenCalled();
  destroy();
});
