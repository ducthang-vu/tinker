// A next-render hook source for tests: it keeps the hooks, and `render()` runs them, as a render
// does. Tests that build a router on a bare injector provide it, through testRouterProviders.

import { DOCUMENT, provide, type Provider, WINDOW } from "@tinker/core";
import type { Route } from "../router/route.ts";
import { provideRouter, type ProvideRouterOptions } from "../router/provide-router.ts";
import { NEXT_RENDER_HOOKS, ScrollRestoration, type NextRenderHooks } from "./scroll-restoration.ts";
import { BrowserViewport, VIEWPORT } from "./viewport.ts";

/** A next-render source that runs its hooks when the test calls `render`. */
export interface FakeNextRenderHooks {
  /** The hooks a router uses, to provide under NEXT_RENDER_HOOKS. */
  readonly hooks: NextRenderHooks;
  /** Runs the hooks registered so far, once each, as a render does. */
  render(): void;
}

/**
 * A next-render source that keeps its hooks until `render` runs them.
 *
 * @returns The fake source.
 */
export function fakeNextRenderHooks(): FakeNextRenderHooks {
  let waiting: (() => void)[] = [];
  return {
    hooks: {
      afterNextRender: (hook) => {
        const entry = (): void => {
          waiting = waiting.filter((item) => item !== entry);
          hook();
        };
        waiting.push(entry);
        return () => {
          waiting = waiting.filter((item) => item !== entry);
        };
      },
    },
    render: () => {
      const due = waiting;
      waiting = [];
      for (const hook of due) {
        hook();
      }
    },
  };
}

/**
 * A next-render source that runs each hook as soon as the current task ends, as a render would.
 * Tests that do not check the timing of a scroll use it, through provideTestRoutes.
 */
export const immediateNextRenderHooks: NextRenderHooks = {
  afterNextRender: (hook) => {
    let live = true;
    queueMicrotask(() => {
      if (live) {
        hook();
      }
    });
    return () => {
      live = false;
    };
  },
};

/**
 * The providers the scroll needs in a test that builds a router on a bare injector: a fake
 * next-render source, the scroll service, and the browser's viewport (which a test never scrolls,
 * since its fake source never renders). They come first, so they win over provideRouter's.
 *
 * @returns The providers.
 */
export function testScrollProviders(): Provider[] {
  return [
    provide(WINDOW, { useValue: window }),
    provide(NEXT_RENDER_HOOKS, { useValue: immediateNextRenderHooks }),
    provide(ScrollRestoration, { useClass: ScrollRestoration }),
    provide(VIEWPORT, { useClass: BrowserViewport }),
  ];
}

/**
 * The providers of a router that uses the browser's own location, for the tests that check the
 * address bar or the history. The page is the test's document, then the scroll's test providers.
 *
 * @param routes The top-level routes.
 * @param options The router options.
 * @returns The providers.
 */
export function browserRouterProviders(
  routes: readonly Route[],
  options: ProvideRouterOptions = {},
): Provider[] {
  return [
    provide(DOCUMENT, { useValue: document }),
    ...testScrollProviders(),
    ...provideRouter(routes, options),
  ];
}

/**
 * The providers of a router for a router's own test on a bare injector: the scroll's test
 * providers, then the router's own. A test of app code uses provideTestRoutes instead.
 *
 * @param routes The top-level routes.
 * @param options The router options.
 * @returns The providers.
 */
export function testRouterProviders(
  routes: readonly Route[],
  options: ProvideRouterOptions = {},
): Provider[] {
  return [
    provide(DOCUMENT, { useValue: document }),
    ...testScrollProviders(),
    ...provideRouter(routes, options),
  ];
}
