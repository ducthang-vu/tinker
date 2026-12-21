// The tick scheduler: the one place that knows how a tick is timed. The Ticker asks it to run
// a callback soon, and knows nothing of frames or timers. The default, FrameTickScheduler, runs
// an ordinary tick on the next animation frame or timer, whichever comes first, so the writes
// made across a few awaits share one tick. A tick requested by a render runs in a microtask, so
// the render's own follow-up writes still reach the DOM before the browser paints. A host without
// frames, such as a server, provides another one with TICK_SCHEDULER.

import { Injectable, inject } from "../../../di/index.ts";
import { WINDOW } from "../tokens.ts";

/** Options for one scheduled tick. */
export interface TickOptions {
  /**
   * True when a render asked for the tick: during the render, or in the microtask after it. The
   * scheduler may then run the tick in a microtask, before the next paint.
   */
  readonly fromRender?: boolean;
}

/** Runs a callback once, soon. */
export interface TickScheduler {
  /**
   * Runs `run` once, soon: after the current task, and not during this call.
   *
   * @param run What to run.
   * @param options Whether a render asked for it (see TickOptions).
   */
  schedule(run: () => void, options?: TickOptions): void;
}

/**
 * How many render-requested ticks may run in microtasks, one after another, before the scheduler
 * falls back to the frame or the timer. This stops a render that keeps requesting itself from
 * starving the page.
 */
const MAX_FOLLOW_UPS = 100;

/**
 * The browser's tick scheduler.
 *
 * - An ordinary tick (`fromRender` not set) runs on the next animation frame or timer, whichever
 *   comes first. Writes made before that share one tick. A paint can happen before the tick runs,
 *   so the page may show the old state for a frame.
 * - A render's tick (`fromRender`) runs in a microtask: after the current task and before the
 *   browser paints. After `MAX_FOLLOW_UPS` of them in a row (counted until the next macrotask),
 *   it waits for the frame or timer like an ordinary tick.
 *
 * Background tabs need no frame: the timer runs the ticks there. Where the app has no WINDOW, the
 * timer alone runs them.
 */
@Injectable()
export class FrameTickScheduler implements TickScheduler {
  private readonly win = inject(WINDOW, { optional: true });
  /** Render ticks run in microtasks since the last macrotask. */
  private followUps = 0;
  /** True while the timer that ends the count is pending: at most one per macrotask. */
  private boundaryArmed = false;

  /**
   * Runs `run` once: in a microtask if a render asked for it and the limit allows, else on the
   * next frame or timer.
   *
   * @param run What to run.
   * @param options Whether a render asked for it.
   */
  schedule(run: () => void, options?: TickOptions): void {
    if (options?.fromRender && this.followUps < MAX_FOLLOW_UPS) {
      this.armBoundary();
      this.followUps++;
      queueMicrotask(run);
      return;
    }
    this.yieldTo(run);
  }

  /**
   * Ends the count when the next macrotask starts. A timer queued now runs only after the current
   * microtasks drain, so a render chain that never yields keeps the count and reaches the limit.
   */
  private armBoundary(): void {
    if (this.boundaryArmed) {
      return;
    }
    this.boundaryArmed = true;
    setTimeout(() => {
      this.boundaryArmed = false;
      this.followUps = 0;
    });
  }

  /** Runs `run` on the next frame or timer, whichever comes first, once, and ends the count. */
  private yieldTo(run: () => void): void {
    const win = this.win;
    // Whichever fires first cancels the other, so `run` runs once.
    const once = () => {
      if (win && frame !== undefined) {
        win.cancelAnimationFrame(frame);
      }
      clearTimeout(timer);
      this.followUps = 0;
      run();
    };
    const frame = win ? win.requestAnimationFrame(once) : undefined;
    const timer = setTimeout(once);
  }
}
