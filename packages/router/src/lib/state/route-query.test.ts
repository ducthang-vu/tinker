import { expect, test } from "vitest";
import { Injector, inject, runInInjectionContext } from "@tinker/core";
import { getOrThrow, isNone } from "@tinker/functional";
import { makeAppPath } from "../destination/app-path.ts";
import { provideRouter } from "../router/provide-router.ts";
import { Router } from "../router/router.ts";
import { routeFragment, routeQuery } from "./route-query.ts";
import { testRouterProviders } from "./next-render-hooks.fake.ts";

class Page {}

/** A router over a home route and a todos route, at the root URL, with the injector to read it. */
function createRouter(): { router: Router; inContext: <T>(fn: () => T) => T; destroy: () => void } {
  window.history.replaceState(null, "", "/");
  const { injector, destroy } = Injector.create({
    providers: testRouterProviders([
      { path: "", component: Page },
      { path: "todos", component: Page },
    ]),
  });
  const router = runInInjectionContext(injector, () => inject(Router));
  return {
    router,
    inContext: (fn) => runInInjectionContext(injector, fn),
    destroy,
  };
}

test("routeQuery gives every key of the query", async () => {
  const { router, inContext, destroy } = createRouter();
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], { tab: "done" }, undefined));
  const query = inContext(() => routeQuery());
  expect(query())
    .toEqual({ tab: "done" });
  destroy();
});

test("routeQuery gives an empty object when the URL has no query", async () => {
  const { inContext, destroy } = createRouter();
  const query = inContext(() => routeQuery());
  expect(query())
    .toEqual({});
  destroy();
});

test("routeQuery follows a navigation", async () => {
  const { router, inContext, destroy } = createRouter();
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], { tab: "done" }, undefined));
  const query = inContext(() => routeQuery());
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], { tab: "open" }, undefined));
  expect(query().tab)
    .toBe("open");
  destroy();
});

test("routeFragment gives the fragment, and None when the URL has none", async () => {
  const { router, inContext, destroy } = createRouter();
  const fragment = inContext(() => routeFragment());
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], {}, "top"));
  expect(getOrThrow(fragment(), () => new Error("no fragment")))
    .toBe("top");
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], {}, undefined));
  expect(isNone(fragment()))
    .toBe(true);
  destroy();
});

test("routeQuery keeps the same object when a navigation does not change the query", async () => {
  const { router, inContext, destroy } = createRouter();
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], { tab: "done" }, undefined));
  const query = inContext(() => routeQuery());
  const before = query();
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], { tab: "done" }, "top"));
  expect(query())
    .toBe(before);
  destroy();
});

test("routeQuery is notified when a key is removed", async () => {
  const { router, inContext, destroy } = createRouter();
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], { tab: "done" }, undefined));
  const query = inContext(() => routeQuery());
  const before = query();
  await router.navigate(makeAppPath([{ kind: "segment", value: "todos" }], {}, undefined));
  expect(query()).not.toBe(before);
  expect(query())
    .toEqual({});
  destroy();
});
