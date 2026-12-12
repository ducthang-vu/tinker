import { describe, expect, test } from "vitest";
import { inject, Injector, runInInjectionContext, provide } from "../../../../di/index.ts";
import { depthOf, type ViewNode, ViewScheduler } from "./view-scheduler.ts";
import { TaskQueue, viewOrder } from "./task-queue.ts";
import { Ticker } from "../ticker.ts";
import { TICK_SCHEDULER } from "../../tokens.ts";
import { FrameTickScheduler } from "../tick-scheduler.ts";

/** A view node `depth` owners below a root: depth 0 is a root. */
const nodeAt = (depth: number): ViewNode => (depth === 0 ? {} : { owner: nodeAt(depth - 1) });

/** The scheduler and the queue it fills. */
function setup() {
  const { injector } = Injector.create({
    providers: [
      Ticker,
      provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
      TaskQueue,
      ViewScheduler,
    ],
  });
  return runInInjectionContext(injector, () => ({
    views: inject(ViewScheduler),
    tasks: inject(TaskQueue),
  }));
}

describe("ViewScheduler", () => {
  test("a view's depth is how many owners it has", () => {
    expect([0, 1, 3].map((depth) => depthOf(nodeAt(depth))))
      .toEqual([0, 1, 3]);
  });

  test("queues a view at the order of its depth, a root's without a node", () => {
    const { views, tasks } = setup();
    views.schedule({ run: () => {} });
    expect(tasks.first)
      .toBe(viewOrder(0));
    tasks.discard();
    views.schedule({ run: () => {} }, nodeAt(2));
    expect(tasks.first)
      .toBe(viewOrder(2));
  });

  test("forNode queues the views of that node", () => {
    const { views, tasks } = setup();
    const log: string[] = [];
    views.forNode(nodeAt(2))
      .schedule({ run: () => log.push("deep") });
    views.forNode(nodeAt(0))
      .schedule({ run: () => log.push("root") });
    tasks.flush();
    expect(log)
      .toEqual(["root", "deep"]);
  });
});
