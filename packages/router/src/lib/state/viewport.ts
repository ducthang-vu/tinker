// The viewport: the scroll position of the page, which the router saves and restores with the
// history. The browser's WINDOW is the default. A test replaces it, as it replaces the location.

import { inject, Injectable, InjectionToken, WINDOW } from "@tinker/core";

/** The scroll position of the page. */
export interface Viewport {
  /** The vertical scroll position of the page, in pixels. */
  scrollY(): number;
  /** Scrolls the page to the vertical position `y`, in pixels. */
  scrollTo(y: number): void;
}

/** The viewport the router uses: the page's scroll position. */
export const VIEWPORT = new InjectionToken<Viewport>("VIEWPORT");

@Injectable()
/** The browser's window: its vertical scroll position. */
export class BrowserViewport implements Viewport {
  private readonly win = inject(WINDOW);

  /**
   * The vertical scroll position of the page.
   *
   * @returns The position, in pixels.
   */
  scrollY(): number {
    return this.win.scrollY;
  }

  /**
   * Scrolls the page to the vertical position `y`.
   *
   * @param y The position, in pixels.
   */
  scrollTo(y: number): void {
    this.win.scrollTo(0, y);
  }
}
