// The idle scheduler: when the router's background preloads run. The preloader waits for the
// scheduler to say the host is idle, and knows nothing of idle callbacks or timers. The default,
// BrowserIdleScheduler, waits for `requestIdleCallback` on the app's WINDOW, or a timer where there
// is none. A host without idle callbacks, such as a server, provides its own IDLE_SCHEDULER.

import { inject, Injectable, InjectionToken, WINDOW } from "@tinker/core";

/** Says when the host is idle. */
export interface IdleScheduler {
  /**
   * Resolves when the host is idle, or soon after.
   *
   * @returns A promise that resolves when the host is idle.
   */
  whenIdle(): Promise<void>;
}

/** When the router's background preloads run (default: BrowserIdleScheduler). */
export const IDLE_SCHEDULER = new InjectionToken<IdleScheduler>("IDLE_SCHEDULER");

@Injectable()
/** The browser's idle scheduler: `requestIdleCallback`, or a timer where the browser has none. */
export class BrowserIdleScheduler implements IdleScheduler {
  private readonly win = inject(WINDOW, { optional: true });

  /**
   * Resolves when the browser is idle, or on the next timer turn where `requestIdleCallback` is not
   * available.
   *
   * @returns A promise that resolves when the browser is idle.
   */
  whenIdle(): Promise<void> {
    const win = this.win;
    return new Promise((resolve) => {
      if (win && "requestIdleCallback" in win) {
        win.requestIdleCallback(() => resolve());
      } else {
        setTimeout(resolve, 0);
      }
    });
  }
}
