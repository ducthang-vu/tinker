import { expect, test } from "vitest";
import { Injector, inject, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";

class Page {}

const ROUTES: Route[] = [
  { path: "", component: Page },
  { path: "a", component: Page },
  { path: "b", component: Page },
];

/** A router over the routes, at the root URL. */
function createRouter(): { router: Router; destroy: () => void } {
  window.history.replaceState(null, "", "/");
  const { injector, destroy } = Injector.create({ providers: testRouterProviders(ROUTES) });
  return { router: runInInjectionContext(injector, () => inject(Router)), destroy };
}

/** The path to the top-level route `segment`, or the root for an empty segment. */
function at(segment: string) {
  return makeAppPath(segment === "" ? [] : [{ kind: "segment", value: segment }], {}, undefined);
}

/** The destinations of the history, oldest first, as URLs. */
function urlsOf(router: Router): string[] {
  return router.history()
    .map((entry) => entry.destination.format());
}

test("the history holds each committed navigation, oldest first, from startup", async () => {
  const { router, destroy } = createRouter();
  await router.navigate(at("a"));
  await router.navigate(at("b"));
  expect(urlsOf(router))
    .toEqual(["/", "/a", "/b"]);
  destroy();
});

test("a rejected navigation is not added to the history", async () => {
  const { router, destroy } = createRouter();
  await router.navigate(at("a"));
  await router.navigate(at("no-such-route"));
  expect(urlsOf(router))
    .toEqual(["/", "/a"]);
  destroy();
});
