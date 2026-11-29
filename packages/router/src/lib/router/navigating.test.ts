import { expect, test } from "vitest";
import { Injector, inject, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";

class Page {}

test("isNavigating is true while a lazy load runs, and false once the navigation has settled", async () => {
  window.history.replaceState(null, "", "/");
  let finish: () => void = () => undefined;
  const routes: Route[] = [
    {
      path: "lazy",
      loadChildren: () => new Promise((resolve) => {
        finish = () => resolve([{ path: "", component: Page }]);
      }),
    },
  ];
  const { injector, destroy } = Injector.create({ providers: testRouterProviders(routes) });
  const router = runInInjectionContext(injector, () => inject(Router));
  expect(router.isNavigating())
    .toBe(false);
  const outcome = router.navigate(makeAppPath([{ kind: "segment", value: "lazy" }], {}, undefined));
  expect(router.isNavigating())
    .toBe(true);
  finish();
  await outcome;
  expect(router.isNavigating())
    .toBe(false);
  destroy();
});
