// The providers of the router: the browser's location, the Location that reads it, and the
// Router over the route tree. An app calls provideRouter once, when it bootstraps.

import { type Class, computed, inject, Injector, type Maybe, provide, type Provider, RenderHooks } from "@tinker/core";
import { Location } from "../location/location.ts";
import { isEqual } from "@tinker/functional";
import { ActivatedRoute } from "../state/activated-route.ts";
import { NextRouteWithComponent, shownAfter } from "../state/next-route-with-component.ts";
import { BrowserPlatformLocation, PLATFORM_LOCATION } from "../location/platform-location.ts";
import { Router } from "./router.ts";
import { AppPathBuilder } from "../destination/app-path-builder.ts";
import type { Route } from "./route.ts";
import { seedChildren } from "./lazy-children.ts";
import { NoPreloading, PreloadStrategy } from "./preload.ts";
import { Title } from "../state/title.ts";
import { BrowserIdleScheduler, IDLE_SCHEDULER } from "./idle-scheduler.ts";
import { BrowserViewport, VIEWPORT } from "../state/viewport.ts";
import { NEXT_RENDER_HOOKS, ScrollRestoration } from "../state/scroll-restoration.ts";

/** The options of provideRouter. */
export interface ProvideRouterOptions {
  /**
   * The preload strategy the router uses, provided as PreloadStrategy. The first provider of a
   * token wins, so a PreloadStrategy provider listed before provideRouter overrides it. The default
   * is NoPreloading.
   */
  readonly preload?: Class<PreloadStrategy>;
}

/**
 * The providers for a router over `routes`, the top-level routes of the app, using the browser's
 * location. Every route shows a component, and the top-level ones are checked too.
 * @param routes The top-level routes of the app.
 * @param options The router options, such as the preload strategy.
 * @returns The providers of the router.
 */
export function provideRouter(
  routes: readonly Route[],
  options: ProvideRouterOptions = {},
): readonly Provider[] {
  // The router matches over one tree: the routes are the children of a root that is never shown.
  const root: Route = { path: "", loadChildren: () => Promise.resolve(routes) };
  seedChildren(root, routes);
  return [
    provide(PLATFORM_LOCATION, { useClass: BrowserPlatformLocation }),
    provide(Location, { useClass: Location }),
    provide(AppPathBuilder, { useClass: AppPathBuilder }),
    provide(PreloadStrategy, { useClass: options.preload ?? NoPreloading }),
    provide(Title, { useClass: Title }),
    provide(IDLE_SCHEDULER, { useClass: BrowserIdleScheduler }),
    provide(VIEWPORT, { useClass: BrowserViewport }),
    provide(NEXT_RENDER_HOOKS, {
      useFactory: () => {
        const hooks = inject(RenderHooks);
        return { afterNextRender: (hook) => hooks.afterNextRender(hook) };
      },
    }),
    provide(ScrollRestoration, { useClass: ScrollRestoration }),
    provide(Router, { useFactory: () => new Router(root, inject(Location), inject(Injector)) }),
    provide(ActivatedRoute, { useFactory: () => inject(Router).rootRoute }),
    provide(NextRouteWithComponent, {
      useFactory: () => {
        const router = inject(Router);
        // Readers run only when the shown route changes, by the content of the Maybe.
        return computed(
          () => shownAfter(router.activated(), router.rootRoute),
          (a, b) => isEqual(a, b),
        );
      },
    }),
  ];
}
