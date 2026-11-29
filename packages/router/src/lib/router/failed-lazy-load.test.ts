import { expect, test } from "vitest";
import { Injector, inject, runInInjectionContext } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";
import { Router } from "./router.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";

class Page {}

test("a failed lazy load rejects its navigation, and the next navigation calls the loader again", async () => {
  window.history.replaceState(null, "", "/");
  let calls = 0;
  const routes: Route[] = [
    {
      path: "lazy",
      loadChildren: () => {
        calls += 1;
        return calls === 1
          ? Promise.reject(new Error("network down"))
          : Promise.resolve([{ path: "", component: Page }]);
      },
    },
  ];
  const { injector, destroy } = Injector.create({ providers: testRouterProviders(routes) });
  const router = runInInjectionContext(injector, () => inject(Router));
  const destination = makeAppPath([{ kind: "segment", value: "lazy" }], {}, undefined);

  const first = await router.navigate(destination);
  expect(first.kind)
    .toBe("rejected");
  expect(first)
    .toMatchObject({ reason: "FAILED" });
  expect(calls)
    .toBe(1);

  const second = await router.navigate(destination);
  expect(second.kind)
    .toBe("done");
  expect(calls)
    .toBe(2);
  destroy();
});
