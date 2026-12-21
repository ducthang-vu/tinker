// The ticker: decides WHEN change detection ticks. One per engine.
//
// Schedulers ask it for a tick whenever they get work (`requestTick`). It
// runs at most one tick per request burst, however many requests come in, by
// calling the tick registered with `onTick` (ChangeDetection registers its
// own). What a tick does is ChangeDetection's business, not the ticker's. When
// the tick runs is the TickScheduler's business: the ticker knows no frames or
// timers, so a host with another timing provides its own TICK_SCHEDULER.
//
// A request made by a render (during a tick, or in the microtask after it) is
// marked `fromRender`, so the scheduler can run the follow-up tick before the
// paint. See docs/change-detection.md, "When a tick runs".
//
// Requests made during a tick are covered by it: the next request after
// the tick schedules a new one. This is the one place to change if ticks
// should run at another moment (see https://github.com/ducthang-vu/tinker/issues).

import { Injectable, inject } from "../../../di/index.ts";
import { TICK_SCHEDULER } from "../tokens.ts";

@Injectable()
export class Ticker {
  private readonly scheduler = inject(TICK_SCHEDULER);
  /** What a tick does: nothing until ChangeDetection registers its tick. */
  private tick: () => void = () => {};
  private tickRequested = false;
  /** True during a tick and until the microtask after it: requests then come from a render. */
  private rendering = false;

  /** Register what a tick does (ChangeDetection's `tick`). Replaces an earlier one. */
  onTick(tick: () => void): void {
    this.tick = tick;
  }

  /**
   * Run a tick soon, once however often it is called. The tick is scheduled by TICK_SCHEDULER: a
   * write made in the same task, or after an `await` that resolves within it, is covered by the
   * same tick.
   */
  requestTick(): void {
    if (this.tickRequested) {
      return;
    }
    this.tickRequested = true;
    this.scheduler.schedule(() => this.runTick(), { fromRender: this.rendering });
  }

  /** Runs the tick, marking the render window: this tick and the microtask after it. */
  private runTick(): void {
    this.rendering = true;
    try {
      this.tick();
    } finally {
      // Only now: requests made during the tick were handled by it.
      this.tickRequested = false;
      queueMicrotask(() => {
        this.rendering = false;
      });
    }
  }
}
