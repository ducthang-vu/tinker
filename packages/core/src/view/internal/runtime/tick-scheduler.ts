// The tick scheduler: the one place that knows how a tick is timed. The Ticker asks it to run a
// callback soon, and knows nothing of frames or timers. The default, FrameTickScheduler, runs the
// callback on the next animation frame or timer, whichever comes first. A host without frames,
// such as a server, provides another one with TICK_SCHEDULER.

import { Injectable } from "../../../di/index.ts";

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
 * The browser's tick scheduler: `run` runs on the next animation frame or timer, whichever comes
 * first, so a write made in the same task is covered by the same tick, and a frame is not drawn
 * before the tick runs. The timer is the fallback for a background tab, where no frame is drawn.
 * Where there is no `requestAnimationFrame`, the timer alone runs it.
 */
@Injectable()
export class FrameTickScheduler implements TickScheduler {
  /**
   * Runs `run` on the next frame or timer, whichever comes first, once.
   *
   * @param run What to run.
   */
  schedule(run: () => void): void {
    // Whichever fires first cancels the other, so `run` runs once.
    const once = () => {
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }
      clearTimeout(timer);
      run();
    };
    const frame = typeof requestAnimationFrame === "function"
      ? requestAnimationFrame(once)
      : undefined;
    const timer = setTimeout(once);
  }
}
