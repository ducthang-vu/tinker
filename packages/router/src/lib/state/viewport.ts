// The viewport: the scroll position of the page, which the router saves and restores with the
// history. The browser's window is the default. A test replaces it, as it replaces the location.

import { InjectionToken } from "@tinker/core";

/** The scroll position of the page. */
export interface Viewport {
  /** The vertical scroll position of the page, in pixels. */
  scrollY(): number;
  /** Scrolls the page to the vertical position `y`, in pixels. */
  scrollTo(y: number): void;
}

/** The viewport the router uses: the page's scroll position. */
export const VIEWPORT = new InjectionToken<Viewport>("VIEWPORT");

/** The browser's window: its vertical scroll position. */
export const browserViewport: Viewport = {
  scrollY: () => window.scrollY,
  scrollTo: (y) => window.scrollTo(0, y),
};
