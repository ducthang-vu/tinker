// The task queue: the work of a tick, effects and views together, in one order.
// The two schedulers (EffectScheduler, ViewScheduler) put their watches in it;
// ChangeDetection drains it, a batch per round.
//
// Each task has an order, a number: the smaller runs first. A view runs after
// the views that own it, and an effect runs after the view that holds its
// element (which sets its inputs) and before the views below that one:
//
//   order 0         the effects of no view: services, the root component
//   order 1         the views at depth 0 (a root component's view)
//   order 2         the effects of the elements in a depth-0 view
//   order 3         the views at depth 1
//   ...             order 2d + 1: a view at depth d
//                   order 2d + 2: an effect of an element in a view at depth d
//
// A view's depth is how many views own it (see ViewNode).
//
// A batch runs the queued tasks in order. Tasks queued while it runs wait for the
// next batch. But when one of them comes before the next task of the batch (a
// parent view setting the input that a child's effect reads), the batch stops
// there: the rest of it waits too, and the next batch runs them all in order.
// So a task never runs while a task that comes before it is queued, unless that
// one was queued by a task that comes after it (data flowing up the tree).

import { inject, Injectable } from "../../../../di/index.ts";
import type { Runnable } from "../../../../signals/index.ts";
import { runAll } from "../../../../utils/run-all.ts";
import { Ticker } from "../ticker.ts";

/** The order of an effect of no view: before every view. */
export const FIRST_ORDER = 0;

/** The order of a view at `depth`. */
export function viewOrder(depth: number): number {
  return 2 * depth + 1;
}

/** The order of an effect of an element in the view at `depth`: after it, before those below. */
export function effectOrder(depth: number): number {
  return 2 * depth + 2;
}

@Injectable()
export class TaskQueue {
  /** The queued tasks, each with its order. */
  private readonly queue = new Map<Runnable, number>();
  /** The smallest order queued since the current batch started. */
  private firstQueued = Number.POSITIVE_INFINITY;

  /** Asked for a tick whenever a task is queued. */
  private readonly ticker = inject(Ticker);

  /** How many tasks are queued. */
  get pending(): number {
    return this.queue.size;
  }

  /** The order of the first queued task: infinite when none is. */
  get first(): number {
    return Math.min(...this.queue.values());
  }

  /** Whether a view is queued (a view's order is odd). */
  get hasViews(): boolean {
    return [...this.queue.values()].some((order) => order % 2 === 1);
  }

  /**
   * Queue `task` at `order`, once however often it is scheduled (at its latest
   * order), and request a tick.
   */
  schedule(task: Runnable, order: number): void {
    this.enqueue(task, order);
    this.ticker.requestTick();
  }

  /**
   * Run the tasks queued now, as one batch, in order; tasks of the same order keep
   * the order they were queued in. Tasks queued meanwhile wait for the next batch;
   * when one comes before the next task of the batch, the batch stops there, and the
   * rest waits with it. Every task that runs does so even if one throws; the first
   * error is re-thrown at the end.
   */
  flush(): void {
    const batch = [...this.queue].sort(([, left], [, right]) => left - right);
    this.queue.clear();
    this.firstQueued = Number.POSITIVE_INFINITY;
    runAll(batch.map(([task, order]) => () => this.runUnlessOvertaken(task, order)));
  }

  /** Drop the queued tasks (e.g. after an endless loop was detected). */
  discard(): void {
    this.queue.clear();
  }

  /**
   * Run `task`, unless a task that comes before it was queued since the batch
   * started: then it waits for the next batch, queued again (it keeps its place if
   * it was queued again already).
   */
  private runUnlessOvertaken(task: Runnable, order: number): void {
    if (this.firstQueued < order) {
      this.enqueue(task, order);
      return;
    }
    task.run();
  }

  /** Queue `task` at `order`, once, and remember the smallest order queued. */
  private enqueue(task: Runnable, order: number): void {
    this.queue.set(task, order);
    this.firstQueued = Math.min(this.firstQueued, order);
  }
}
