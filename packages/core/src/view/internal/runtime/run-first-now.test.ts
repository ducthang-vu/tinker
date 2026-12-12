import { describe, expect, test } from "vitest";
import { signal, watch } from "../../../signals/index.ts";
import { RunFirstNow } from "./run-first-now.ts";
import { inject, Injector, runInInjectionContext, provide } from "../../../di/index.ts";
import { Ticker } from "./ticker.ts";
import { ViewScheduler } from "./schedulers/view-scheduler.ts";
import { TaskQueue } from "./schedulers/task-queue.ts";
import { isNone, getOrElse } from "@tinker/functional";
import { TICK_SCHEDULER } from "../tokens.ts";
import { FrameTickScheduler } from "./tick-scheduler.ts";

/** A ViewScheduler and its queue (ticks are requested, never run here: flush by hand). */
function scheduler(): { views: ViewScheduler; tasks: TaskQueue } {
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

describe("RunFirstNow", () => {
  test("runs the first request now, and passes later ones to the next scheduler", () => {
    const { views: next, tasks } = scheduler();
    const count = signal(1);
    const seen: number[] = [];

    watch(() => void seen.push(count()), new RunFirstNow(next));
    expect(seen)
      .toEqual([1]);
    expect(tasks.pending)
      .toBe(0);

    count.set(2);
    expect(seen)
      .toEqual([1]);
    expect(tasks.pending)
      .toBe(1);
    tasks.flush();
    expect(seen)
      .toEqual([1, 2]);
  });

  test("keeps the first run's error instead of throwing it", () => {
    const firstRun = new RunFirstNow(scheduler().views);
    expect(isNone(firstRun.failure))
      .toBe(true);

    const error = new Error("first render failed");
    const handle = watch(() => {
      throw error;
    }, firstRun);

    expect(getOrElse(firstRun.failure, undefined))
      .toBe(error);
    handle.destroy();
  });

  test("a successful first run has no failure", () => {
    const firstRun = new RunFirstNow(scheduler().views);
    watch(() => {}, firstRun);
    expect(isNone(firstRun.failure))
      .toBe(true);
  });

  test("later errors are not kept: they surface through the next scheduler", () => {
    const { views: next, tasks } = scheduler();
    const firstRun = new RunFirstNow(next);
    const fail = signal(false);
    watch(() => {
      if (fail()) {
        throw new Error("later");
      }
    }, firstRun);

    fail.set(true);
    expect(() => tasks.flush())
      .toThrow("later");
    expect(isNone(firstRun.failure))
      .toBe(true);
  });
});
