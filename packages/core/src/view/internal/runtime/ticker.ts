// The ticker: decides WHEN change detection ticks. One per engine.
//
// Schedulers ask it for a tick whenever they get work (`requestTick`). It
// runs at most one tick per request burst, however many requests come in, by
// calling the tick registered with `onTick` (ChangeDetection registers its
// own). What a tick does is ChangeDetection's business, not the ticker's. When
// the tick runs is the TickScheduler's business: the ticker knows no frames or
// timers, so a host with another timing provides its own TICK_SCHEDULER.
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
    this.scheduler.schedule(() => {
      try {
        this.tick();
      } finally {
        // Only now: requests made during the tick were handled by it.
        this.tickRequested = false;
      }
    });
  }
}
