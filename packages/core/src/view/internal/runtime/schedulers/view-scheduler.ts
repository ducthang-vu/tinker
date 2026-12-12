// The view scheduler: the queue of views to re-render, one of the two
// phases of change detection (see ChangeDetection, which drains it
// as `changeDetection.views`).
//
// Every view has a watch (see ComponentFactory), given this scheduler. When
// the watch may need to re-run, it asks this scheduler, which queues it
// (once, however often it is asked) and requests a tick. The tick flushes
// the queue, parents first: only the views that were scheduled re-render.
//
// Parents first holds for the whole tick, not only for one batch: a view is
// ranked by how many owners it has, a batch runs the shallowest views first, and
// it stops before a view when a shallower one was queued while it ran (a parent
// that set a child's input). What it did not run waits for the next round, with
// the views queued meanwhile, so no view runs while a view above it is queued.

import { inject, Injectable } from "../../../../di/index.ts";
import type { Runnable, WatchScheduler } from "../../../../signals/index.ts";
import { runAll } from "../../../../utils/run-all.ts";
import { Ticker } from "../ticker.ts";
import type { ViewBoundary } from "../view-boundary.ts";

/**
 * A view's place in the view tree: a direct link to the node of the view that
 * owns it (the view holding its host element, or the view a container was
 * attached to). A root view has no owner.
 */
export interface ViewNode {
  readonly owner?: ViewNode;
  /** The boundary of the component whose template the view renders (see ViewBoundary). */
  readonly boundary?: ViewBoundary;
}

/** How many owners a view has, found by following its direct links. */
function rankOf(node: ViewNode): number {
  let rank = 0;
  for (let owner = node.owner; owner !== undefined; owner = owner.owner) {
    rank += 1;
  }
  return rank;
}

@Injectable()
export class ViewScheduler implements WatchScheduler {
  /** The queued updates, each with the rank of its view (how many owners it has). */
  private readonly queue = new Map<Runnable, number>();
  /** The rank of the shallowest view queued since the current batch started. */
  private shallowestQueued = Number.POSITIVE_INFINITY;

  /** Asked for a tick whenever a view is queued. */
  private readonly ticker = inject(Ticker);

  /** How many view updates are queued. */
  get pending(): number {
    return this.queue.size;
  }

  /** The depth (owner count) of the shallowest queued view: infinite when none is. */
  get depthOfShallowest(): number {
    return Math.min(...this.queue.values());
  }

  /**
   * Queue a view's watch, once however often it is scheduled, and request a tick.
   * `node` is the view's place in the view tree: a view's update runs after the
   * updates of the views that own it (see `flush`).
   */
  schedule(task: Runnable, node: ViewNode = {}): void {
    this.enqueue(task, rankOf(node));
    this.ticker.requestTick();
  }

  /** A watch scheduler for the views of `node`, as the watches of those views need. */
  forNode(node: ViewNode): WatchScheduler {
    return { schedule: (task) => this.schedule(task, node) };
  }

  /**
   * Run the view updates queued now, as one batch, parents first: an update can
   * change the inputs of the views inside it, which then run after it. Updates of
   * the same owner depth keep the order they were queued in. Updates scheduled meanwhile
   * stay queued for the next round of the tick. The batch stops before an update
   * when a shallower view was queued meanwhile: that update, and the rest of the
   * batch, stay queued with it, and the next round runs them parents first. Every
   * update that runs does so even if one throws; the first error is re-thrown at the end.
   */
  flush(): void {
    const batch = [...this.queue].sort(([, left], [, right]) => left - right);
    this.queue.clear();
    this.shallowestQueued = Number.POSITIVE_INFINITY;
    runAll(batch.map(([task, rank]) => () => this.runUnlessOvertaken(task, rank)));
  }

  /** Drop the queued updates (e.g. after an endless loop was detected). */
  discard(): void {
    this.queue.clear();
  }

  /**
   * Run `task`, unless a view shallower than its own was queued since the batch
   * started: then it waits for the next round, queued again (it keeps its place
   * if it was queued again already).
   */
  private runUnlessOvertaken(task: Runnable, rank: number): void {
    if (this.shallowestQueued < rank) {
      this.enqueue(task, rank);
      return;
    }
    task.run();
  }

  /** Queue `task` at `rank`, once, and remember the shallowest rank queued. */
  private enqueue(task: Runnable, rank: number): void {
    this.queue.set(task, rank);
    this.shallowestQueued = Math.min(this.shallowestQueued, rank);
  }
}
