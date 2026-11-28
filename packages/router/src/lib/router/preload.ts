// Preloading: which top-level lazy routes the router downloads in the background. The app picks
// the strategy with a provider of PreloadStrategy, or with the `preload` option of provideRouter.

import type { Route } from "./route.ts";

/** Decides which top-level lazy routes the router downloads in the background. */
export abstract class PreloadStrategy {
  /**
   * Whether the router should download the children of `route` before a navigation asks for them.
   * The router asks only about top-level routes that have loadChildren, no canMatch, and no
   * children loaded yet, so a strategy cannot download a guarded route.
   *
   * @param route A top-level route with loadChildren.
   * @returns true to download its children in the background.
   */
  abstract shouldPreload(route: Route): boolean;
}

/** The default strategy: no route is preloaded. */
export class NoPreloading extends PreloadStrategy {
  /**
   * Never preloads.
   *
   * @returns false.
   */
  shouldPreload(): boolean {
    return false;
  }
}

/** Preloads every top-level lazy route the router is allowed to preload. */
export class PreloadAll extends PreloadStrategy {
  /**
   * Preloads every route it is asked about.
   *
   * @returns true.
   */
  shouldPreload(): boolean {
    return true;
  }
}
