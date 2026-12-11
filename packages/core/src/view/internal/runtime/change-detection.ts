// Change detection: WHAT a tick does. One per engine, for its whole life;
// each `tick()` is one cycle.
//
// It drains one queue per phase, in phase order:
//   - `effects` (EffectScheduler): effects to re-run, first, so state settles;
//   - `views` (ViewScheduler): views to re-render, parents first.
// Watches are given the queue of their phase (a view's watch gets `views`).
// Queuing work asks the Ticker for a tick; the Ticker decides WHEN (one per
// microtask) and calls `tick()`, registered here. A tick drains the queues
// round after round, until both are empty. A round flushes one phase: the
// effects while any is queued, else the views:
//
//   tick:
//     effects: one round per batch, until no effect is queued (an effect
//              writing a signal another effect reads queues it again), so
//              the views render the state the effects end with
//     views:   one round, parents first (see ViewScheduler); what it queues
//              (an effect, a view whose input it set) runs in the next rounds,
//              effects first again
//     ...      until no queue has work; then, if views rendered: a round running
//              the render hooks (see RenderHookRegistry); what they change is
//              flushed in the next rounds
//
// Together with the view scheduler, this keeps a view from rendering while an
// effect or a view above it is still queued. A view runs before a parent only
// when its own update (or an effect it set off) schedules the parent: data
// flowing up, which runs the parent and then the view again.
//
// A tick that does not settle within 100 rounds is an endless loop: it
// throws ChangeDetectionLoopError and drops the queued work. Every queued
// task runs even if some throw; the first error is re-thrown once the tick
// is over. A view's update does not throw: its component's boundary reports
// the error (see ViewBoundary), so one broken component leaves the others.
//
// A caller that needs the ticks to be over flushes them (`flush`), or waits for
// the microtasks that request them and then flushes (the test bed does this).

import { inject, Injectable } from "../../../di/index.ts";
import { runAll, runBatches } from "../../../utils/run-all.ts";
import { EffectScheduler } from "./schedulers/effect-scheduler.ts";
import { RenderHookRegistry } from "./render-hook-registry.ts";
import { Ticker } from "./ticker.ts";
import { ViewScheduler } from "./schedulers/view-scheduler.ts";

/** How many rounds a tick may take before it is considered an endless loop. */
const MAX_ROUNDS = 100;

/** Thrown when a tick does not settle: updates keep creating more updates. */
export class ChangeDetectionLoopError extends Error {
  constructor(rounds: number) {
    super(
      `Change detection did not settle after ${rounds} rounds: an update probably writes a signal `
      + `that something updated in the same tick reads`,
    );
    this.name = "ChangeDetectionLoopError";
  }
}

@Injectable()
export class ChangeDetection {
  /** The effects to re-run. They run before any view, until none is queued. */
  readonly effects = inject(EffectScheduler);
  /** The views to re-render, once no effect is queued. */
  readonly views = inject(ViewScheduler);

  /** The phases, in order: a round flushes the first one with work. */
  private readonly phases = [this.effects, this.views];
  /** Run once effects and views settled, if views rendered since they last ran. */
  private readonly renderHooks = inject(RenderHookRegistry);
  private viewsRendered = false;
  private readonly ticker = inject(Ticker);

  constructor() {
    this.ticker.onTick(() => this.tick());
  }

  /**
   * A view rendered outside a tick (its first render, during its creation):
   * request a tick, whose render hooks then run as if it had rendered there.
   */
  viewRendered(): void {
    this.viewsRendered = true;
    this.ticker.requestTick();
  }

  /**
   * Run a tick now: every queued task, one phase per round, round after round,
   * until settled. One loop guard covers the whole tick.
   */
  tick(): void {
    this.settle({ count: 0 });
  }

  /**
   * Flush the phases, a round each, until none has work. Once they settled,
   * if views rendered, run the render hooks, as a round of their own: work
   * they create (a signal write) is flushed in the next rounds.
   */
  private settle(rounds: { count: number }): void {
    runBatches(() => {
      const batch = this.nextBatch();
      if (batch.length > 0 && ++rounds.count > MAX_ROUNDS) {
        for (const phase of this.phases) {
          phase.discard();
        }
        this.viewsRendered = false;
        throw new ChangeDetectionLoopError(MAX_ROUNDS);
      }
      return batch;
    });
  }

  /**
   * The next round: the first phase with work, else the render hooks if views
   * rendered, else nothing.
   */
  private nextBatch(): (() => void)[] {
    const due = this.phases.find((phase) => phase.pending > 0);
    if (due !== undefined) {
      this.viewsRendered ||= due === this.views;
      return [() => due.flush()];
    }
    if (this.viewsRendered && this.renderHooks.hasHooks) {
      this.viewsRendered = false;
      return [() => this.renderHooks.rendered()];
    }
    this.viewsRendered = false;
    return [];
  }
}
