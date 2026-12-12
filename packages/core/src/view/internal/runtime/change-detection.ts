// Change detection: WHAT a tick does. One per engine, for its whole life;
// each `tick()` is one cycle.
//
// Watches queue their work in one TaskQueue, effects and views together, in
// one order (see TaskQueue): a view after the views that own it, an effect
// after the view holding its element and before the views below it.
// Watches are given the scheduler of their kind (a view's watch gets `views`).
// Queuing work asks the Ticker for a tick; the Ticker decides WHEN (one per
// microtask) and calls `tick()`, registered here. A tick drains the queue
// round after round, a batch per round, until it is empty:
//
//   tick:
//     round:  a batch, in order; it stops early when a task that comes before
//             the rest is queued (a view setting the input a child's effect
//             reads), and the rest waits for the next round
//     ...     until nothing is queued; then, if views rendered: a round running
//             the render hooks (see RenderHookRegistry); what they change is
//             run in the next rounds
//
// So a task never runs while a task that comes before it is still queued. A view
// runs before a parent only when its own update (or an effect it set off)
// schedules the parent: data flowing up, which runs the parent and then the view
// again.
//
// Going down the view tree is progress, not a loop: the round count starts
// again each time a round starts later in the order than any before it in the
// tick. A tick that takes 100 rounds without that is an endless loop: it
// throws ChangeDetectionLoopError and drops the queued work. So does a tick of
// 10,000 rounds in all (a tree that keeps going deeper, such as a component
// that keeps rendering itself). Every queued task runs even if some throw; the
// first error is re-thrown once the tick is over. A view's update does not
// throw: its component's boundary reports the error (see ViewBoundary), so one
// broken component leaves the others.
//
// In development mode, a view that renders twice in a tick is reported (see
// DoubleRenderCheck): the views tell it when they render (`viewRendered`).
//
// A caller that needs the ticks to be over flushes them (`flush`), or waits for
// the microtasks that request them and then flushes (the test bed does this).

import { inject, Injectable } from "../../../di/index.ts";
import { runAll, runBatches } from "../../../utils/run-all.ts";
import { TaskQueue } from "./schedulers/task-queue.ts";
import { EffectScheduler } from "./schedulers/effect-scheduler.ts";
import { RenderHookRegistry } from "./render-hook-registry.ts";
import { Ticker } from "./ticker.ts";
import { type ViewNode, ViewScheduler } from "./schedulers/view-scheduler.ts";
import { DoubleRenderCheck } from "./double-render-check.ts";
import { DEV_MODE, DEV_WARNING } from "../tokens.ts";

/** How many rounds a tick may take, without going deeper, before it is an endless loop. */
const MAX_ROUNDS = 100;
/** How many rounds a tick may take in all, however deep it goes. */
const MAX_TICK_ROUNDS = 10_000;

/** The loop guard's count of a tick's rounds. */
interface Rounds {
  /** Rounds since the tick last went deeper in the view tree. */
  sinceDeeper: number;
  /** Rounds in all. */
  total: number;
  /** The latest order a round of the tick started at (-1 before any). */
  latest: number;
}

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
  /** Queues the effects to re-run. */
  readonly effects = inject(EffectScheduler);
  /** Queues the views to re-render. */
  readonly views = inject(ViewScheduler);

  /** The effects and the views queued, in the order they run. */
  private readonly tasks = inject(TaskQueue);
  /** Run once effects and views settled, if views rendered since they last ran. */
  private readonly renderHooks = inject(RenderHookRegistry);
  private viewsRendered = false;
  private readonly ticker = inject(Ticker);
  /** In development mode, reports a view rendered twice in a tick. */
  private readonly doubleRenders = new DoubleRenderCheck(
    inject(DEV_MODE, { optional: true }) ?? false,
    inject(DEV_WARNING, { optional: true }) ?? ((message) => console.warn(message)),
  );

  constructor() {
    this.ticker.onTick(() => this.tick());
  }

  /** How many effects and views are queued. */
  get pending(): number {
    return this.tasks.pending;
  }

  /**
   * A view's update ran (its watch saw a change). `name` names the view in a
   * development-mode report, if it renders twice in a tick.
   */
  viewUpdated(node: ViewNode, name: string): void {
    this.doubleRenders.viewRendered(node, name);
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
   * Run a tick now: every queued task, a batch per round, round after round,
   * until settled. One loop guard covers the whole tick.
   */
  tick(): void {
    this.doubleRenders.startPass();
    try {
      this.settle({ sinceDeeper: 0, total: 0, latest: -1 });
    } finally {
      this.doubleRenders.endTick();
    }
  }

  /**
   * Flush the queue, a batch per round, until it is empty. Once they settled,
   * if views rendered, run the render hooks, as a round of their own: work
   * they create (a signal write) is flushed in the next rounds.
   */
  private settle(rounds: Rounds): void {
    runBatches(() => {
      const batch = this.nextBatch(rounds);
      if (batch.length > 0) {
        this.count(rounds);
      }
      return batch;
    });
  }

  /** Count a round; past either limit, the tick is an endless loop. */
  private count(rounds: Rounds): void {
    rounds.sinceDeeper += 1;
    rounds.total += 1;
    if (rounds.sinceDeeper > MAX_ROUNDS) {
      this.stopLoop(MAX_ROUNDS);
    }
    if (rounds.total > MAX_TICK_ROUNDS) {
      this.stopLoop(MAX_TICK_ROUNDS);
    }
  }

  /** Drop the queued work and throw: the tick did not settle within `rounds`. */
  private stopLoop(rounds: number): never {
    this.tasks.discard();
    this.viewsRendered = false;
    throw new ChangeDetectionLoopError(rounds);
  }

  /** A round starting later in the order than any before it in the tick: the count starts again. */
  private wentDeeper(rounds: Rounds): void {
    const first = this.tasks.first;
    if (first > rounds.latest) {
      rounds.latest = first;
      rounds.sinceDeeper = 0;
    }
  }

  /**
   * The next round: a batch of the queue, else the render hooks if views
   * rendered, else nothing.
   */
  private nextBatch(rounds: Rounds): (() => void)[] {
    if (this.tasks.pending > 0) {
      this.wentDeeper(rounds);
      this.viewsRendered ||= this.tasks.hasViews;
      return [() => this.tasks.flush()];
    }
    if (this.viewsRendered && this.renderHooks.hasHooks) {
      this.viewsRendered = false;
      // What the hooks write is a new pass: the views that read it render again.
      this.doubleRenders.startPass();
      return [() => this.renderHooks.rendered()];
    }
    this.viewsRendered = false;
    return [];
  }
}
