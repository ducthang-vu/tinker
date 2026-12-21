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
 * How many ticks may run one after another in microtasks, each scheduled by the last, before the
 * scheduler yields to the frame or the timer, so a chain of ticks cannot starve rendering.
 */
const MAX_CHAINED_TICKS = 100;

/**
 * The browser's tick scheduler. `run` runs in a microtask: after the current task and before the
 * browser paints, so a frame never shows state that a queued tick has yet to write. A tick
 * scheduled by a tick in the same chain counts toward `MAX_CHAINED_TICKS`; past it, `run` waits for
 * the next animation frame or timer, whichever comes first, which lets rendering happen. Background
 * tabs need no frame: the microtask runs there too. Where the app has no WINDOW, the timer alone
 * runs the yielded ticks.
 */
@Injectable()
export class FrameTickScheduler implements TickScheduler {
  private readonly win = inject(WINDOW, { optional: true });
  /** True while a tick runs in a microtask. */
  private running = false;
  /** Microtask ticks run in the current chain. */
  private chained = 0;

  /**
   * Runs `run` once, before the next paint, or after the next frame or timer once the chain is
   * too long.
   *
   * @param run What to run.
   */
  schedule(run: () => void): void {
    if (!this.running) {
      this.chained = 0;
    }
    if (this.running && this.chained >= MAX_CHAINED_TICKS) {
      this.yieldTo(run);
      return;
    }
    queueMicrotask(() => this.runInChain(run));
  }

  /** Runs `run` in a microtask, counting it as one link of the chain. */
  private runInChain(run: () => void): void {
    this.running = true;
    this.chained++;
    try {
      run();
    } finally {
      this.running = false;
    }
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
