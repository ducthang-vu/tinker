// The tick scheduler: the one place that knows how a tick is timed. The Ticker asks it to run a
// callback soon, and knows nothing of frames or timers. The default, FrameTickScheduler, runs the
// callback in a microtask, so it runs before the browser paints. A host without frames, such as a
// server, provides another one with TICK_SCHEDULER.

import { Injectable, inject } from "../../../di/index.ts";
import { WINDOW } from "../tokens.ts";

/** Runs a callback once, soon. */
export interface TickScheduler {
  /**
   * Runs `run` once, soon: after the current task, and not during this call.
   *
   * @param run What to run.
   */
  schedule(run: () => void): void;
}

/**
 * How many ticks may run in microtasks before the scheduler yields to the frame or the timer, so
 * rendering cannot be starved. The count is of microtask ticks since the last macrotask, however
 * they were scheduled: a promise loop that writes on every turn counts as a chain too.
 */
const MAX_CHAINED_TICKS = 100;

/**
 * The browser's tick scheduler. `run` runs in a microtask: after the current task and before the
 * browser paints, so a frame never shows state that a queued tick has yet to write. Once
 * `MAX_CHAINED_TICKS` microtask ticks have run since the last macrotask, `run` waits for the next
 * animation frame or timer, whichever comes first, which lets rendering happen. Background tabs
 * need no frame: the microtask runs there too. Where the app has no WINDOW, the timer alone runs
 * the yielded ticks.
 */
@Injectable()
export class FrameTickScheduler implements TickScheduler {
  private readonly win = inject(WINDOW, { optional: true });
  /** Microtask ticks run since the last macrotask. */
  private chained = 0;
  /** True while the timer that ends the count is pending: at most one per macrotask. */
  private boundaryArmed = false;

  /**
   * Runs `run` once, before the next paint, or after the next frame or timer once the count of
   * microtask ticks has reached the limit.
   *
   * @param run What to run.
   */
  schedule(run: () => void): void {
    if (this.chained >= MAX_CHAINED_TICKS) {
      this.yieldTo(run);
      return;
    }
    this.armBoundary();
    queueMicrotask(() => this.runInChain(run));
  }

  /** Runs `run` in a microtask, counting it toward the limit. */
  private runInChain(run: () => void): void {
    this.chained++;
    run();
  }

  /**
   * Ends the count when the next macrotask starts. A timer queued now runs only after the current
   * microtasks drain, so a chain that never yields keeps the count and reaches the limit.
   */
  private armBoundary(): void {
    if (this.boundaryArmed) {
      return;
    }
    this.boundaryArmed = true;
    setTimeout(() => {
      this.boundaryArmed = false;
      this.chained = 0;
    });
  }

  /** Runs `run` on the next frame or timer, whichever comes first, once, and ends the chain. */
  private yieldTo(run: () => void): void {
    const win = this.win;
    // Whichever fires first cancels the other, so `run` runs once.
    const once = () => {
      if (win && frame !== undefined) {
        win.cancelAnimationFrame(frame);
      }
      clearTimeout(timer);
      this.chained = 0;
      run();
    };
    const frame = win ? win.requestAnimationFrame(once) : undefined;
    const timer = setTimeout(once);
  }
}
