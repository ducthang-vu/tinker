import { expect, test } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import { PLATFORM_LOCATION, type PlatformLocation } from "../location/platform-location.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";
import type { Route } from "./route.ts";
import { Router } from "./router.ts";

class Page {}

const ROUTES: Route[] = [
  { path: "", component: Page },
  { path: "a", component: Page },
];

/** A browser at `/` that refuses every new history entry, as a browser can. */
const refusing: PlatformLocation = {
  url: () => "/",
  state: () => null,
  push: () => {
    throw new Error("the browser refused the entry");
  },
  replace: () => undefined,
  onPop: () => () => undefined,
};

test("a navigation the browser refuses leaves the URL and the activated routes as they were", async () => {
  window.history.replaceState(null, "", "/");
  const { injector, destroy } = Injector.create({
    providers: [provide(PLATFORM_LOCATION, { useValue: refusing }), ...testRouterProviders(ROUTES)],
  });
  const router = runInInjectionContext(injector, () => inject(Router));
  const before = router.activated();
  const outcome = await router.navigate(makeAppPath([{ kind: "segment", value: "a" }], {}, undefined));
  expect(outcome)
    .toMatchObject({ kind: "rejected", reason: "FAILED", source: "COMMIT" });
  expect(router.url()
    .format())
    .toBe("/");
  expect(router.activated())
    .toBe(before);
  destroy();
});
