// The viewport: the scroll position of the page, which the router saves and restores with the
// history. The browser's WINDOW is the default. A test replaces it, as it replaces the location.
// Where there is no WINDOW (a server), the page does not scroll: its position is 0.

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
  private readonly win = inject(WINDOW, { optional: true });

  /**
   * The vertical scroll position of the page.
   *
   * @returns The position, in pixels: 0 where there is no window.
   */
  scrollY(): number {
    return this.win?.scrollY ?? 0;
  }

  /**
   * Scrolls the page to the vertical position `y`.
   *
   * @param y The position, in pixels. Nothing happens where there is no window.
   */
  scrollTo(y: number): void {
    this.win?.scrollTo(0, y);
  }
}
