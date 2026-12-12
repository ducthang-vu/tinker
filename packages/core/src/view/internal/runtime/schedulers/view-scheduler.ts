// The view scheduler: how a view's watch is queued for change detection.
//
// Every view has a watch (see ComponentFactory), given this scheduler for its
// node. When the watch may need to re-run, it asks this scheduler, which puts it
// in the tick's TaskQueue (once, however often it is asked) at the order of the
// view's depth, after the views that own it. Only the views that were scheduled
// re-render.

import { inject, Injectable } from "../../../../di/index.ts";
import type { Runnable, WatchScheduler } from "../../../../signals/index.ts";
import type { ViewBoundary } from "../view-boundary.ts";
import { TaskQueue, viewOrder } from "./task-queue.ts";

/**
 * A view's place in the view tree: a direct link to the node of the view that
 * owns it (the view holding its host element, or the view a container was
 * attached to). A root view has no owner.
 */
export interface ViewNode {
  readonly owner?: ViewNode | undefined;
  /** The boundary of the component whose template the view renders (see ViewBoundary). */
  readonly boundary?: ViewBoundary | undefined;
}

/** A view's depth: how many owners it has, found by following its direct links. */
export function depthOf(node: ViewNode): number {
  let depth = 0;
  for (let owner = node.owner; owner !== undefined; owner = owner.owner) {
    depth += 1;
  }
  return depth;
}

@Injectable()
export class ViewScheduler implements WatchScheduler {
  private readonly tasks = inject(TaskQueue);

  /**
   * Queue a view's watch, once however often it is scheduled, and request a tick.
   * `node` is the view's place in the view tree: its update runs after the
   * updates of the views that own it.
   */
  schedule(task: Runnable, node: ViewNode = {}): void {
    this.tasks.schedule(task, viewOrder(depthOf(node)));
  }

  /** A watch scheduler for the views of `node`, as the watches of those views need. */
  forNode(node: ViewNode): WatchScheduler {
    return { schedule: (task) => this.schedule(task, node) };
  }
}
