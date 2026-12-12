import { describe, expect, test, vi } from "vitest";
import { inject, Injector, runInInjectionContext, provide } from "../../../../di/index.ts";
import { signal, watch } from "../../../../signals/index.ts";
import { type ViewNode, ViewScheduler } from "./view-scheduler.ts";
import { Ticker } from "../ticker.ts";
import { TICK_SCHEDULER } from "../../tokens.ts";
import { FrameTickScheduler } from "../tick-scheduler.ts";

/** A view node `depth` owners below a root: depth 0 is a root. */
const nodeAt = (depth: number): ViewNode => (depth === 0 ? {} : { owner: nodeAt(depth - 1) });

/** A task that records its runs. */
const task = (log: string[], name: string, run?: () => void) => ({
  run() {
    log.push(name);
    run?.();
  },
});

/** The scheduler and its Ticker, from an injector; tick requests are counted. */
function setup() {
  const { injector } = Injector.create({
    providers: [
      Ticker,
      provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
      ViewScheduler,
    ],
  });
  const { scheduler, ticker } = runInInjectionContext(injector, () => ({
    scheduler: inject(ViewScheduler),
    ticker: inject(Ticker),
  }));
  const requestTick = vi.spyOn(ticker, "requestTick");
  const requests = {
    get count() {
      return requestTick.mock.calls.length;
    },
  };
  return { scheduler, requests, log: [] as string[] };
}

describe("ViewScheduler", () => {
  test("queues tasks, requests a tick each time, and runs them on flush", () => {
    const { scheduler, requests, log } = setup();
    scheduler.schedule(task(log, "a"));
    scheduler.schedule(task(log, "b"));
    expect(requests.count)
      .toBe(2);
    expect(scheduler.pending)
      .toBe(2);
    expect(log)
      .toEqual([]); // it only queues
    scheduler.flush();
    expect(log)
      .toEqual(["a", "b"]);
    expect(scheduler.pending)
      .toBe(0);
  });

  test("a task scheduled twice runs once", () => {
    const { scheduler, log } = setup();
    const a = task(log, "a");
    scheduler.schedule(a);
    scheduler.schedule(a);
    scheduler.flush();
    expect(log)
      .toEqual(["a"]);
  });

  test("flush runs one batch: tasks scheduled meanwhile wait for the next one", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "a", () => scheduler.schedule(task(log, "b"))));
    scheduler.flush();
    expect(log)
      .toEqual(["a"]);
    expect(scheduler.pending)
      .toBe(1);
    scheduler.flush();
    expect(log)
      .toEqual(["a", "b"]);
  });

  test("every task runs even if one throws; the first error is re-thrown", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "a", () => {
      throw new Error("first");
    }));
    scheduler.schedule(task(log, "b", () => {
      throw new Error("second");
    }));
    scheduler.schedule(task(log, "c"));
    expect(() => scheduler.flush())
      .toThrow("first");
    expect(log)
      .toEqual(["a", "b", "c"]);
  });

  test("discard drops the queued tasks without running them", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "a"));
    scheduler.discard();
    scheduler.flush();
    expect(log)
      .toEqual([]);
    expect(scheduler.pending)
      .toBe(0);
  });

  test("only the watches affected by a change are queued", () => {
    const { scheduler } = setup();
    const count = signal(0);
    const other = signal(0);
    const log: string[] = [];
    watch(() => log.push(`count ${count()}`), scheduler);
    watch(() => log.push(`other ${other()}`), scheduler);
    scheduler.flush();
    count.set(1);
    count.set(2);
    scheduler.flush();
    expect(log)
      .toEqual(["count 0", "other 0", "count 2"]);
  });
});

describe("ViewScheduler: parents first", () => {
  test("a batch runs the shallower views first, whatever the order they were queued in", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "child"), nodeAt(2));
    scheduler.schedule(task(log, "root"), nodeAt(0));
    scheduler.schedule(task(log, "parent"), nodeAt(1));
    scheduler.flush();
    expect(log)
      .toEqual(["root", "parent", "child"]);
  });

  test("views at the same depth keep the order they were queued in", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "b"), nodeAt(1));
    scheduler.schedule(task(log, "a"), nodeAt(1));
    scheduler.flush();
    expect(log)
      .toEqual(["b", "a"]);
  });

  test("a view queued again keeps one place, at its latest depth", () => {
    const { scheduler, log } = setup();
    const view = task(log, "view");
    scheduler.schedule(view, nodeAt(3));
    scheduler.schedule(task(log, "other"), nodeAt(1));
    scheduler.schedule(view, nodeAt(0));
    scheduler.flush();
    expect(log)
      .toEqual(["view", "other"]);
  });

  test("forDepth queues the views at that depth", () => {
    const { scheduler, log } = setup();
    scheduler.forNode(nodeAt(2))
      .schedule(task(log, "deep"));
    scheduler.forNode(nodeAt(0))
      .schedule(task(log, "root"));
    scheduler.flush();
    expect(log)
      .toEqual(["root", "deep"]);
  });

  test("a shallower view queued by an update stops the batch: the rest waits, and runs after it", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "parent", () => scheduler.schedule(task(log, "late"), nodeAt(0))), nodeAt(0));
    scheduler.schedule(task(log, "child"), nodeAt(1));
    scheduler.flush();
    expect(log)
      .toEqual(["parent"]);
    expect(scheduler.pending)
      .toBe(2);
    scheduler.flush();
    expect(log)
      .toEqual(["parent", "late", "child"]);
  });

  test("a parent that queues its child: the grandchild queued before waits for the child", () => {
    const { scheduler, log } = setup();
    const parent: ViewNode = {};
    const child: ViewNode = { owner: parent };
    const grandchild: ViewNode = { owner: child };
    scheduler.schedule(task(log, "grandchild"), grandchild);
    scheduler.schedule(task(log, "parent", () => scheduler.schedule(task(log, "child"), child)), parent);
    scheduler.flush();
    scheduler.flush();
    expect(log)
      .toEqual(["parent", "child", "grandchild"]);
  });

  test("a view queued at the depth of the views still waiting, or deeper, waits for the next batch", () => {
    const { scheduler, log } = setup();
    scheduler.schedule(task(log, "a", () => {
      scheduler.schedule(task(log, "sibling"), nodeAt(1));
      scheduler.schedule(task(log, "deep"), nodeAt(3));
    }), nodeAt(1));
    scheduler.schedule(task(log, "b"), nodeAt(1));
    scheduler.flush();
    expect(log)
      .toEqual(["a", "b"]);
    scheduler.flush();
    expect(log)
      .toEqual(["a", "b", "sibling", "deep"]);
  });

  test("depthOfShallowest is the depth of the shallowest queued view", () => {
    const { scheduler, log } = setup();
    expect(scheduler.depthOfShallowest)
      .toBe(Number.POSITIVE_INFINITY);
    scheduler.schedule(task(log, "deep"), nodeAt(3));
    scheduler.schedule(task(log, "shallow"), nodeAt(1));
    expect(scheduler.depthOfShallowest)
      .toBe(1);
  });

  test("a view of the batch queued again while it waits keeps one place", () => {
    const { scheduler, log } = setup();
    const child = task(log, "child");
    scheduler.schedule(task(log, "parent", () => {
      scheduler.schedule(task(log, "late"), nodeAt(0));
      scheduler.schedule(child, nodeAt(1));
    }), nodeAt(0));
    scheduler.schedule(child, nodeAt(1));
    scheduler.flush();
    expect(scheduler.pending)
      .toBe(2);
    scheduler.flush();
    expect(log)
      .toEqual(["parent", "late", "child"]);
  });
});
