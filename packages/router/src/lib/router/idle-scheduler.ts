// The idle scheduler: when the router's background preloads run. The preloader waits for the
// scheduler to say the host is idle, and knows nothing of idle callbacks or timers. The default,
// BrowserIdleScheduler, waits for `requestIdleCallback`, or a timer where the browser has none. A
// host without idle callbacks, such as a server, provides its own IDLE_SCHEDULER.

import { Injectable, InjectionToken } from "@tinker/core";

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
  /**
   * Resolves when the browser is idle, or on the next timer turn where `requestIdleCallback` is not
   * available.
   *
   * @returns A promise that resolves when the browser is idle.
   */
  whenIdle(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        window.requestIdleCallback(() => resolve());
      } else {
        setTimeout(resolve, 0);
      }
    });
  }
}
