import { describe, expect, test } from "vitest";
import { inject, Injector, runInInjectionContext, provide } from "../../../../di/index.ts";
import { EffectScheduler } from "./effect-scheduler.ts";
import { effectOrder, FIRST_ORDER, TaskQueue } from "./task-queue.ts";
import type { ViewNode } from "./view-scheduler.ts";
import { Ticker } from "../ticker.ts";
import { TICK_SCHEDULER } from "../../tokens.ts";
import { FrameTickScheduler } from "../tick-scheduler.ts";

/** The scheduler and the queue it fills. */
function setup() {
  const { injector } = Injector.create({
    providers: [
      Ticker,
      provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
      TaskQueue,
      EffectScheduler,
    ],
  });
  return runInInjectionContext(injector, () => ({
    effects: inject(EffectScheduler),
    tasks: inject(TaskQueue),
  }));
}

describe("EffectScheduler", () => {
  test("an effect of no view is queued before every view", () => {
    const { effects, tasks } = setup();
    effects.schedule({ run: () => {} });
    expect(tasks.first)
      .toBe(FIRST_ORDER);
  });

  test("below no view is the scheduler itself", () => {
    const { effects } = setup();
    expect(effects.below(undefined))
      .toBe(effects);
  });

  test("an effect of an element in a view is queued after that view", () => {
    const { effects, tasks } = setup();
    const child: ViewNode = { owner: {} };
    effects.below(child)
      .schedule({ run: () => {} });
    expect(tasks.first)
      .toBe(effectOrder(1));
  });
});
