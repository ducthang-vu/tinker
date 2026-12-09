// The background download of preloaded routes. The routes are loaded one at a time, each when the
// browser is idle. A run stops at the next step once it is cancelled, so it never starts a download
// that no longer matters. A download that is already running is not aborted: it finishes, and its
// children are kept for the next navigation.

import type { PreloadStrategy } from "./preload.ts";
import type { Route } from "./route.ts";
import { loadChildrenOnce, loadedChildrenOf } from "./lazy-children.ts";

/**
 * Downloads the children of the top-level routes the strategy chooses, one at a time, each when the
 * browser is idle. A failed download is not kept, so the next navigation to the route tries again.
 *
 * @param root The root of the route tree, whose children are the top-level routes.
 * @param strategy The strategy that chooses the routes.
 * @param isCancelled Asked before each download: true stops the run.
 * @returns A promise that resolves when the run stops or has no more routes to download.
 */
export async function preloadInBackground(
  root: Route,
  strategy: PreloadStrategy,
  isCancelled: () => boolean,
): Promise<void> {
  for (const route of loadedChildrenOf(root) ?? []) {
    const loader = route.loadChildren;
    if (
      loader === undefined
      || route.canMatch !== undefined
      || loadedChildrenOf(route) !== undefined
      || !strategy.shouldPreload(route)
    ) {
      continue;
    }
    await whenIdle();
    if (isCancelled()) {
      return;
    }
    const hold = loadChildrenOnce(route, loader);
    await hold.promise.catch(() => undefined);
    hold.release();
  }
}

/**
 * Resolves when the browser is idle, or on the next timer turn where `requestIdleCallback` is not
 * available.
 *
 * @returns A promise that resolves when the browser is idle.
 */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      window.requestIdleCallback(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}
