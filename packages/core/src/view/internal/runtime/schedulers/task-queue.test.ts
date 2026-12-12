import { describe, expect, test, vi } from "vitest";
import { inject, Injector, runInInjectionContext, provide } from "../../../../di/index.ts";
import { signal, watch } from "../../../../signals/index.ts";
import { effectOrder, FIRST_ORDER, TaskQueue, viewOrder } from "./task-queue.ts";
import { Ticker } from "../ticker.ts";
import { TICK_SCHEDULER } from "../../tokens.ts";
import { FrameTickScheduler } from "../tick-scheduler.ts";

/** A task that records its runs. */
const task = (log: string[], name: string, run?: () => void) => ({
  run() {
    log.push(name);
    run?.();
  },
});

/** The queue and its Ticker, from an injector; tick requests are counted. */
function setup() {
  const { injector } = Injector.create({
    providers: [
      Ticker,
      provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
      TaskQueue,
    ],
  });
  const { tasks, ticker } = runInInjectionContext(injector, () => ({
    tasks: inject(TaskQueue),
    ticker: inject(Ticker),
  }));
  const requestTick = vi.spyOn(ticker, "requestTick");
  const requests = {
    get count() {
      return requestTick.mock.calls.length;
    },
  };
  return { tasks, requests, log: [] as string[] };
}

describe("the orders", () => {
  test("an effect of no view, then by depth: a view, then the effects of its elements", () => {
    expect([FIRST_ORDER, viewOrder(0), effectOrder(0), viewOrder(1), effectOrder(1), viewOrder(2)])
      .toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe("TaskQueue", () => {
  test("queues tasks, requests a tick each time, and runs them on flush", () => {
    const { tasks, requests, log } = setup();
    tasks.schedule(task(log, "a"), 1);
    tasks.schedule(task(log, "b"), 1);
    expect(requests.count)
      .toBe(2);
    expect(tasks.pending)
      .toBe(2);
    expect(log)
      .toEqual([]); // it only queues
    tasks.flush();
    expect(log)
      .toEqual(["a", "b"]);
    expect(tasks.pending)
      .toBe(0);
  });

  test("a task scheduled twice runs once, at its latest order", () => {
    const { tasks, log } = setup();
    const view = task(log, "view");
    tasks.schedule(view, 7);
    tasks.schedule(task(log, "other"), 3);
    tasks.schedule(view, 1);
    tasks.flush();
    expect(log)
      .toEqual(["view", "other"]);
  });

  test("a batch runs in order, whatever the order the tasks were queued in", () => {
    const { tasks, log } = setup();
    tasks.schedule(task(log, "child"), viewOrder(1));
    tasks.schedule(task(log, "its effect"), effectOrder(0));
    tasks.schedule(task(log, "root"), viewOrder(0));
    tasks.schedule(task(log, "service effect"), FIRST_ORDER);
    tasks.flush();
    expect(log)
      .toEqual(["service effect", "root", "its effect", "child"]);
  });

  test("tasks of the same order keep the order they were queued in", () => {
    const { tasks, log } = setup();
    tasks.schedule(task(log, "b"), 3);
    tasks.schedule(task(log, "a"), 3);
    tasks.flush();
    expect(log)
      .toEqual(["b", "a"]);
  });

  test("a task queued during a batch, not before the rest, waits for the next batch", () => {
    const { tasks, log } = setup();
    tasks.schedule(task(log, "a", () => {
      tasks.schedule(task(log, "same order"), 3);
      tasks.schedule(task(log, "later"), 7);
    }), 3);
    tasks.schedule(task(log, "b"), 3);
    tasks.flush();
    expect(log)
      .toEqual(["a", "b"]);
    tasks.flush();
    expect(log)
      .toEqual(["a", "b", "same order", "later"]);
  });

  test("a task queued before the rest stops the batch: the rest waits, and runs after it", () => {
    const { tasks, log } = setup();
    tasks.schedule(task(log, "parent", () => tasks.schedule(task(log, "child's effect"), effectOrder(0))), viewOrder(0));
    tasks.schedule(task(log, "grandchild"), viewOrder(2));
    tasks.flush();
    expect(log)
      .toEqual(["parent"]);
    expect(tasks.pending)
      .toBe(2);
    tasks.flush();
    expect(log)
      .toEqual(["parent", "child's effect", "grandchild"]);
  });

  test("a task of the batch queued again while it waits keeps one place", () => {
    const { tasks, log } = setup();
    const child = task(log, "child");
    tasks.schedule(task(log, "parent", () => {
      tasks.schedule(task(log, "late"), 1);
      tasks.schedule(child, 3);
    }), 1);
    tasks.schedule(child, 3);
    tasks.flush();
    expect(tasks.pending)
      .toBe(2);
    tasks.flush();
    expect(log)
      .toEqual(["parent", "late", "child"]);
  });

  test("first is the order of the first queued task, and hasViews tells if a view is queued", () => {
    const { tasks, log } = setup();
    expect(tasks.first)
      .toBe(Number.POSITIVE_INFINITY);
    expect(tasks.hasViews)
      .toBe(false);
    tasks.schedule(task(log, "effect"), effectOrder(2));
    expect(tasks.hasViews)
      .toBe(false);
    tasks.schedule(task(log, "view"), viewOrder(1));
    expect(tasks.first)
      .toBe(viewOrder(1));
    expect(tasks.hasViews)
      .toBe(true);
  });

  test("every task runs even if one throws; the first error is re-thrown", () => {
    const { tasks, log } = setup();
    tasks.schedule(task(log, "a", () => {
      throw new Error("first");
    }), 1);
    tasks.schedule(task(log, "b", () => {
      throw new Error("second");
    }), 1);
    tasks.schedule(task(log, "c"), 1);
    expect(() => tasks.flush())
      .toThrow("first");
    expect(log)
      .toEqual(["a", "b", "c"]);
  });

  test("discard drops the queued tasks without running them", () => {
    const { tasks, log } = setup();
    tasks.schedule(task(log, "a"), 1);
    tasks.discard();
    tasks.flush();
    expect(log)
      .toEqual([]);
    expect(tasks.pending)
      .toBe(0);
  });

  test("only the watches affected by a change are queued", () => {
    const { tasks } = setup();
    const count = signal(0);
    const other = signal(0);
    const log: string[] = [];
    const scheduler = { schedule: (runnable: { run(): void }) => tasks.schedule(runnable, 1) };
    watch(() => log.push(`count ${count()}`), scheduler);
    watch(() => log.push(`other ${other()}`), scheduler);
    tasks.flush();
    count.set(1);
    count.set(2);
    tasks.flush();
    expect(log)
      .toEqual(["count 0", "other 0", "count 2"]);
  });
});
