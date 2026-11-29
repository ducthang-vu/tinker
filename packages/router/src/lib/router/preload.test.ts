import { expect, test, vi } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import type { Route } from "./route.ts";
import { NoPreloading, PreloadAll, PreloadStrategy } from "./preload.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";

class Page {}

/**
 * A home route and a lazy route, and how many times the lazy route's loader ran. The home route
 * matters: a start URL that matches no route is not a navigation, so nothing would be preloaded.
 */
function lazyRoutes(): { routes: Route[]; calls: () => number } {
  let count = 0;
  const loader = (): Promise<readonly Route[]> => {
    count += 1;
    return Promise.resolve([{ path: "", component: Page }]);
  };
  return {
    routes: [{ path: "", component: Page }, { path: "reports", loadChildren: loader }],
    calls: () => count,
  };
}

/** Creates a router over `providers` at the root URL, and returns it with its destroy. */
function createRouter(
  providers: ReturnType<typeof provideRouter>,
): { router: Router; destroy: () => void } {
  window.history.replaceState(null, "", "/");
  const { injector, destroy } = Injector.create({ providers });
  return { router: runInInjectionContext(injector, () => inject(Router)), destroy };
}

test("does not preload when provideRouter has no preload option", async () => {
  const { routes, calls } = lazyRoutes();
  const { destroy } = createRouter(testRouterProviders(routes));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(calls())
    .toBe(0);
  destroy();
});

test("preloads the top-level lazy routes when the browser is idle, with the preload option", async () => {
  const { routes, calls } = lazyRoutes();
  const { destroy } = createRouter(testRouterProviders(routes, { preload: PreloadAll }));
  await vi.waitFor(() => expect(calls())
    .toBe(1));
  destroy();
});

test("a PreloadStrategy provided before provideRouter overrides the preload option", async () => {
  const { routes, calls } = lazyRoutes();
  const providers = [
    provide(PreloadStrategy, { useClass: PreloadAll }),
    ...testRouterProviders(routes, { preload: NoPreloading }),
  ];
  const { destroy } = createRouter(providers);
  await vi.waitFor(() => expect(calls())
    .toBe(1));
  destroy();
});

test("a navigation to a preloaded route does not download it again", async () => {
  const { routes, calls } = lazyRoutes();
  const { router, destroy } = createRouter(testRouterProviders(routes, { preload: PreloadAll }));
  await vi.waitFor(() => expect(calls())
    .toBe(1));
  const outcome = await router.navigate(makeAppPath([{ kind: "segment", value: "reports" }], {}, undefined));
  expect(outcome.kind)
    .toBe("done");
  expect(calls())
    .toBe(1);
  destroy();
});
