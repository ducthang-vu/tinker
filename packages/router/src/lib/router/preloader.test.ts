import { expect, test, vi } from "vitest";
import { succeed } from "@tinker/functional";
import { AllowCommand } from "../pipeline/guard-step.ts";
import { preloadInBackground } from "./preloader.ts";
import { NoPreloading, PreloadAll, PreloadStrategy } from "./preload.ts";
import { loadedChildrenOf, seedChildren } from "./lazy-children.ts";
import type { Route } from "./route.ts";

class Page {}

/** A lazy route, and how many times its loader ran. */
function lazy(
  path: string,
  loader?: () => Promise<readonly Route[]>,
): { route: Route; calls: () => number } {
  let count = 0;
  const route: Route = {
    path,
    loadChildren: () => {
      count += 1;
      return loader ? loader() : Promise.resolve([{ path: "", component: Page }]);
    },
  };
  return { route, calls: () => count };
}

/** A root whose children are `routes`, seeded as the router seeds it. */
function rootOf(routes: readonly Route[]): Route {
  const root: Route = { path: "", loadChildren: () => Promise.resolve(routes) };
  seedChildren(root, routes);
  return root;
}

/** Preloads the paths it names, and no others. */
class Only extends PreloadStrategy {
  constructor(private readonly paths: readonly string[]) {
    super();
  }

  /**
   * Preloads a route whose path is named.
   *
   * @param route The route asked about.
   * @returns true when the route is named.
   */
  shouldPreload(route: Route): boolean {
    return this.paths.includes(route.path);
  }
}

const never = (): boolean => false;

test("downloads the children of a route the strategy chooses", async () => {
  const chosen = lazy("chosen");
  await preloadInBackground(rootOf([chosen.route]), new PreloadAll(), never);
  expect(chosen.calls())
    .toBe(1);
  expect(loadedChildrenOf(chosen.route))
    .toHaveLength(1);
});

test("does not download a route the strategy declines", async () => {
  const declined = lazy("declined");
  await preloadInBackground(rootOf([declined.route]), new Only([]), never);
  expect(declined.calls())
    .toBe(0);
});

test("does not download a route with canMatch, even when the strategy chooses it", async () => {
  const guarded = lazy("guarded");
  const route: Route = { ...guarded.route, canMatch: [() => succeed(new AllowCommand())] };
  await preloadInBackground(rootOf([route]), new PreloadAll(), never);
  expect(guarded.calls())
    .toBe(0);
});

test("does not download a route whose children are loaded already", async () => {
  const done = lazy("done");
  const root = rootOf([done.route]);
  await preloadInBackground(root, new PreloadAll(), never);
  await preloadInBackground(root, new PreloadAll(), never);
  expect(done.calls())
    .toBe(1);
});

test("skips routes without loadChildren, such as a page", async () => {
  const page: Route = { path: "page", component: Page };
  await preloadInBackground(rootOf([page]), new PreloadAll(), never);
  expect(loadedChildrenOf(page))
    .toBeUndefined();
});

test("does nothing with NoPreloading", async () => {
  const chosen = lazy("chosen");
  await preloadInBackground(rootOf([chosen.route]), new NoPreloading(), never);
  expect(chosen.calls())
    .toBe(0);
});

test("stops before the next download once the run is cancelled", async () => {
  const first = lazy("first");
  const second = lazy("second");
  let cancelled = false;
  const run = preloadInBackground(
    rootOf([first.route, second.route]),
    new PreloadAll(),
    () => cancelled,
  );
  cancelled = true;
  await run;
  expect(first.calls())
    .toBe(0);
  expect(second.calls())
    .toBe(0);
});

test("a failed download is not kept, so a later run tries it again", async () => {
  let attempts = 0;
  const flaky = lazy("flaky", () => {
    attempts += 1;
    return attempts === 1
      ? Promise.reject(new Error("network down"))
      : Promise.resolve([{ path: "", component: Page }]);
  });
  const root = rootOf([flaky.route]);
  await preloadInBackground(root, new PreloadAll(), never);
  expect(loadedChildrenOf(flaky.route))
    .toBeUndefined();
  await preloadInBackground(root, new PreloadAll(), never);
  expect(loadedChildrenOf(flaky.route))
    .toHaveLength(1);
  expect(attempts)
    .toBe(2);
});

test("waits for requestIdleCallback when the browser has it", async () => {
  const idle = vi.fn((callback: () => void) => callback());
  vi.stubGlobal("requestIdleCallback", idle);
  try {
    const chosen = lazy("chosen");
    await preloadInBackground(rootOf([chosen.route]), new PreloadAll(), never);
    expect(idle)
      .toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("preloads nothing when the root has no loaded children", async () => {
  const chosen = lazy("chosen");
  const unseeded: Route = { path: "", loadChildren: () => Promise.resolve([chosen.route]) };
  await preloadInBackground(unseeded, new PreloadAll(), never);
  expect(chosen.calls())
    .toBe(0);
});

test("waits on a timer where there is no window, as on a server", async () => {
  vi.stubGlobal("window", undefined);
  try {
    const chosen = lazy("chosen");
    await preloadInBackground(rootOf([chosen.route]), new PreloadAll(), never);
    expect(chosen.calls())
      .toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
