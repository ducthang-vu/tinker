// The effect scheduler: how an effect's watch is queued for change detection.
//
// An effect's watch is given this scheduler, or the one `below` gives for the
// view its element is in. When it may need to re-run, it asks the scheduler,
// which puts it in the tick's TaskQueue (once, however often it is asked):
//
//   - an effect of no view (a service's, a root component's) before every view;
//   - an effect of an element in a view: after that view, which sets the
//     element's inputs, and before the views below it, which read what the
//     effect writes.

import { inject, Injectable, InjectionToken } from "../../../../di/index.ts";
import type { Runnable, WatchScheduler } from "../../../../signals/index.ts";
import { effectOrder, FIRST_ORDER, TaskQueue } from "./task-queue.ts";
import { depthOf, type ViewNode } from "./view-scheduler.ts";

/**
 * The view holding the element whose injector provides it: its effects run after
 * that view (see EffectScheduler). Absent for an injector of no element, and for a
 * root component, whose host element is in no view.
 */
export const EFFECTS_VIEW = new InjectionToken<ViewNode>("EFFECTS_VIEW");

@Injectable()
export class EffectScheduler implements WatchScheduler {
  private readonly tasks = inject(TaskQueue);

  /** Queue an effect of no view: before every view. */
  schedule(task: Runnable): void {
    this.tasks.schedule(task, FIRST_ORDER);
  }

  /** A scheduler for the effects of an element in `view`: after it, before the views below it. */
  below(view: ViewNode | undefined): WatchScheduler {
    if (view === undefined) {
      return this;
    }
    const order = effectOrder(depthOf(view));
    return { schedule: (task) => this.tasks.schedule(task, order) };
  }
}
