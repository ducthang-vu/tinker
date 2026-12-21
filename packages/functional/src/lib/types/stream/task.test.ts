import { isDeepStrictEqual } from "node:util";
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ap, flatMap, map } from "../../algebra/functor.ts";
import { Left, Right } from "../either.ts";
import { match, use } from "../../core/match.ts";
import { EDGE_VALUES, type MonadUnderTest, monadLaws } from "../../testing/laws.ts";
import { type Cancel, run, Stream, subscribe } from "./stream.ts";
import type { TimerScheduler } from "./timers.ts";
import { withUnhandledReporter } from "./unhandled.ts";
import {
  delay,
  fail,
  fromComputation,
  fromPromise,
  succeed,
  type Task,
  timeout,
  TimeoutError,
  toPromise,
} from "./task.ts";

/** Run a task and record what happens (synchronously, or after timers/promises). */
function record<T, E>(task: Task<T, E>) {
  const log: unknown[] = [];
  const cancel: Cancel = run(task, {
    next: (v) => log.push(["ok", v]),
    error: (e) => log.push(["error", e]),
  });
  return { log, cancel };
}

/**
 * The Error a task failed with, as plain data: whatever was thrown becomes an Error carrying it
 * as its `cause`.
 */
function failure(log: unknown[]) {
  const [kind, error] = log[0] as [string, Error];
  expect(kind)
    .toBe("error");
  expect(error)
    .toBeInstanceOf(Error);
  return { message: error.message, cause: error.cause };
}

describe("Task", () => {
  test("is lazy: nothing happens until run", () => {
    let started = 0;
    const task = fromComputation<number>((ok) => (started++, ok(1)));
    expect(started)
      .toBe(0);
    expect(record(task).log)
      .toEqual([["ok", 1]]);
    expect(record(task).log)
      .toEqual([["ok", 1]]); // can run again
    expect(started)
      .toBe(2);
  });

  test("succeed succeeds, fail fails, and a throwing computation fails", () => {
    expect(record(succeed(1)).log)
      .toEqual([["ok", 1]]);
    expect(record(fail("bad")).log)
      .toEqual([["error", "bad"]]);
    const throwing = fromComputation(() => {
      throw "thrown";
    });
    expect(failure(record(throwing).log))
      .toEqual({ message: "thrown", cause: "thrown" });
  });

  test("a computation that throws a value with no string form fails, and does not throw", () => {
    const bare = Object.create(null) as object;
    const throwing = fromComputation(() => {
      throw bare;
    });
    expect(failure(record(throwing).log).cause)
      .toBe(bare);
  });

  test("calls one handler, once", () => {
    const task = fromComputation<number>((ok, error) => {
      ok(1);
      ok(2);
      error(new Error("late"));
    });
    expect(record(task).log)
      .toEqual([["ok", 1]]);
  });

  test("an error thrown by an ok handler is reported as unhandled, not swallowed", () => {
    const reported: unknown[] = [];
    withUnhandledReporter((error) => reported.push(error), () => run(succeed(1), { next: () => {
      throw new Error("in handler");
    } }));
    expect(reported.map((error) => (error as Error).message))
      .toEqual(["in handler"]);
  });

  test("without an error handler, an error is reported as unhandled", () => {
    const reported: unknown[] = [];
    withUnhandledReporter((error) => reported.push(error), () => {
      run(fail("bad"));
      run(fail(new Error("bad")), { next: () => {} });
      run(succeed(1));
    });
    expect(reported)
      .toEqual(["bad", new Error("bad")]);
  });

  test("map transforms the result; an error in f fails the task", () => {
    expect(record(map(succeed(2), (n) => n * 10)).log)
      .toEqual([["ok", 20]]);
    expect(record(map(fail("e"), (n: number) => n * 10)).log)
      .toEqual([["error", "e"]]);
    expect(failure(record(map(succeed(2), () => {
      throw "in f";
    })).log))
      .toEqual({ message: "in f", cause: "in f" });
  });

  test("flatMap chains tasks; errors anywhere fail the whole", () => {
    expect(record(flatMap(succeed(2), (n) => succeed(n + 1))).log)
      .toEqual([["ok", 3]]);
    expect(record(flatMap(fail("first"), (n: number) => succeed(n))).log)
      .toEqual([["error", "first"]]);
    expect(record(flatMap(succeed(2), () => fail("second"))).log)
      .toEqual([["error", "second"]]);
    expect(failure(record(flatMap(succeed(2), () => {
      throw "in f";
    })).log))
      .toEqual({ message: "in f", cause: "in f" });
  });

  test("toPromise resolves or rejects", async () => {
    await expect(toPromise(succeed(1)))
      .resolves
      .toBe(1);
    await expect(toPromise(fail("e")))
      .rejects
      .toBe("e");
  });

  describe("toPromise with an AbortSignal", () => {
    /** A task that never settles on its own, and counts its starts and its cancels. */
    function pending() {
      const counts = { started: 0, cancelled: 0 };
      const task = fromComputation<number, Error>(() => {
        counts.started++;
        return () => {
          counts.cancelled++;
        };
      });
      return { task, counts };
    }

    test("aborting cancels the task and rejects with the reason", async () => {
      const { task, counts } = pending();
      const controller = new AbortController();
      const promise = toPromise(task, controller.signal);
      controller.abort("stop");
      await expect(promise)
        .rejects
        .toBe("stop");
      expect(counts)
        .toEqual({ started: 1, cancelled: 1 });
    });

    test("a signal already aborted rejects without running the task", async () => {
      const { task, counts } = pending();
      await expect(toPromise(task, AbortSignal.abort("early")))
        .rejects
        .toBe("early");
      expect(counts.started)
        .toBe(0);
    });

    test("aborting after the task settled does nothing", async () => {
      const controller = new AbortController();
      let cancelled = 0;
      const task = fromComputation<number, Error>((ok) => {
        queueMicrotask(() => ok(1));
        return () => {
          cancelled++;
        };
      });
      const promise = toPromise(task, controller.signal);
      await expect(promise)
        .resolves
        .toBe(1);
      controller.abort("late");
      // The task's cleanup ran once, when it settled. Aborting afterwards does not run it again.
      expect(cancelled)
        .toBe(1);
    });

    test("a task that settles as it starts leaves no listener on the signal", async () => {
      const controller = new AbortController();
      const added = vi.spyOn(controller.signal, "addEventListener");
      const removed = vi.spyOn(controller.signal, "removeEventListener");
      await expect(toPromise(fail("e"), controller.signal))
        .rejects
        .toBe("e");
      expect(added)
        .toHaveBeenCalledTimes(1);
      const [, listener] = added.mock.calls[0] ?? [];
      expect(removed)
        .toHaveBeenCalledWith("abort", listener);
    });

    test("a task that aborts the signal as it starts is cancelled and rejects", async () => {
      const controller = new AbortController();
      let cancelled = 0;
      const task = fromComputation<number, Error>(() => {
        controller.abort("from inside");
        return () => {
          cancelled++;
        };
      });
      await expect(toPromise(task, controller.signal))
        .rejects
        .toBe("from inside");
      expect(cancelled)
        .toBe(1);
    });
  });

  describe("monad laws, from the testing helpers", () => {
    /**
     * A task's outcome as plain data: its kind, and its value. A task in a value is settled too,
     * so nested tasks compare by their outcomes.
     */
    type Settled = readonly [kind: string, value: unknown];
    function settle(task: Task<unknown, unknown>): Settled {
      const [[kind, value]] = record(task).log as [[string, unknown]];
      return [kind, value instanceof Stream ? settle(value as Task<unknown, unknown>) : value];
    }

    /** Tasks succeeding or failing with each edge value, and tasks nesting a task in a success. */
    const samples: Task<unknown, unknown>[] = [
      ...EDGE_VALUES.map((value) => succeed(value)),
      ...EDGE_VALUES.map((value) => fail(value)),
      succeed(succeed(1)),
      succeed(fail("inner")),
    ];

    const taskMonad: MonadUnderTest<Task<unknown, unknown>, unknown> = {
      name: "Task",
      samples,
      values: EDGE_VALUES,
      of: (value) => succeed(value),
      map: (task, f) => map(task, f),
      flatMap: (task, f) => flatMap(task, f),
      equal: (a, b) => isDeepStrictEqual(settle(a), settle(b)),
      functions: [
        succeed((value: unknown) => [value]),
        succeed((value: unknown) => ({ wrapped: value })),
        // A failed function task: ap fails with its error, whatever the value task is.
        fail("no function") as Task<(value: unknown) => unknown, unknown>,
      ],
      ap: (ff, fa) => ap(ff as Task<(value: unknown) => unknown, unknown>, fa),
      cases: ["ok", "error"],
      successCase: "ok",
      caseOf: (task) => settle(task)[0],
      f: (value) => [value],
      g: (value) => ({ wrapped: value }),
      step: (value) => (value === null ? fail("null") : succeed([value])),
      nextStep: (value) => (value === undefined ? fail("undefined") : succeed({ wrapped: value })),
    };

    for (const [description, check] of monadLaws(taskMonad)) {
      test(description, check);
    }

    // Synchronous tasks only: they settle during the check, so each law compares final outcomes.
    test("every law holds on generated synchronous tasks, values and functions", () => {
      const values = fc.anything({ maxDepth: 2 });
      const tasks = fc.oneof(
        values.map((value) => succeed<unknown>(value)),
        values.map((error) => fail<unknown>(error)),
      );
      fc.assert(
        fc.property(
          fc.array(tasks, { maxLength: 6 }),
          fc.array(values, { maxLength: 4 }),
          fc.func(values),
          fc.func(values),
          fc.func(tasks),
          fc.func(tasks),
          (generatedSamples, generated, f, g, step, nextStep) => {
            monadLaws({
              ...taskMonad,
              samples: [...taskMonad.samples, ...generatedSamples],
              values: [...EDGE_VALUES, ...generated],
              f,
              g,
              step,
              nextStep,
            })
              .forEach(([, check]) => check());
          },
        ),
        { seed: 2026 },
      );
      // Every law, for each run (200 in full, see vitest.setup.ts): slower than the default 5 s.
    }, 30_000);
  });
});

describe("Task as a stream", () => {
  test("a task is a stream of one item, its outcome, then the end", () => {
    const events: unknown[] = [];
    const observe = (task: Task<number, string>) => subscribe(task, {
      next: (item) => events.push(["item", match(item, {
        Left: (e) => ["left", e],
        Right: (v) => ["right", v],
      })]),
      end: (result) => {
        use(result, {
          Left: (e) => {
            events.push(["end", ["left", e]]);
          },
          Right: () => {
            events.push(["end", "right"]);
          },
        });
      },
    });
    observe(succeed(1));
    observe(fail("bad"));
    expect(events)
      .toEqual([
        ["item", ["right", 1]],
        ["end", "right"],
        ["item", ["left", "bad"]],
        ["end", "right"],
      ]);
  });

  test("is lazy as a stream too: each run runs it again", () => {
    let runs = 0;
    const task = fromComputation<number>((ok) => (runs++, ok(runs)));
    expect(runs)
      .toBe(0);
    const seen: number[] = [];
    run(task, { next: (n) => seen.push(n) });
    run(task, { next: (n) => seen.push(n) });
    expect(seen)
      .toEqual([1, 2]);
  });
});

describe("Task with time", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("delay succeeds after the time; cancelling clears the timer", () => {
    const { log } = record(map(delay(100), () => "done"));
    vi.advanceTimersByTime(99);
    expect(log)
      .toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log)
      .toEqual([["ok", "done"]]);

    const cancelled = record(delay(100));
    cancelled.cancel();
    vi.advanceTimersByTime(200);
    expect(cancelled.log)
      .toEqual([]);
    expect(vi.getTimerCount())
      .toBe(0);
  });

  test("cancelling a flatMap cancels whichever step is running", () => {
    const steps: string[] = [];
    const task = flatMap(
      map(delay(100), () => steps.push("first done")),
      () => map(delay(100), () => steps.push("second done")),
    );

    const early = record(task);
    early.cancel(); // during the first step
    vi.advanceTimersByTime(300);
    expect(steps)
      .toEqual([]);

    const late = record(task);
    vi.advanceTimersByTime(150); // the second step is running now
    late.cancel();
    vi.advanceTimersByTime(300);
    expect(steps)
      .toEqual(["first done"]);
    expect(late.log)
      .toEqual([]);
  });

  test("cancelling after the task finished does nothing", () => {
    const { log, cancel } = record(succeed(1));
    cancel();
    expect(log)
      .toEqual([["ok", 1]]);
  });

  test("a wait longer than setTimeout allows still takes its full time", () => {
    const longer = 2 ** 31 + 100;
    const { log } = record(map(delay(longer), () => "done"));
    vi.advanceTimersByTime(longer - 1);
    expect(log)
      .toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log)
      .toEqual([["ok", "done"]]);
  });

  test("timeout: a limit longer than setTimeout allows fires after the full limit", () => {
    const limit = 2 ** 31 + 5;
    const { log } = record(timeout(map(delay(limit + 1000), () => "slow"), limit));
    vi.advanceTimersByTime(limit - 1);
    expect(log)
      .toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log)
      .toHaveLength(1);
    expect(log[0])
      .toEqual(["error", expect.any(TimeoutError)]);
  });

  test("timeout: fails with a TimeoutError and cancels a slow task", () => {
    let finished = false;
    const slow = map(delay(1000), () => (finished = true));
    const { log } = record(timeout(slow, 100));
    vi.advanceTimersByTime(100);
    expect(log)
      .toHaveLength(1);
    const [kind, error] = log[0] as [string, TimeoutError];
    expect(kind)
      .toBe("error");
    expect(error)
      .toBeInstanceOf(TimeoutError);
    expect(error.message)
      .toBe("Task timed out after 100 ms");
    expect(error.milliseconds)
      .toBe(100);
    vi.advanceTimersByTime(2000);
    expect(finished)
      .toBe(false); // the slow task was cancelled
  });

  test("timeout: a fast task wins, and its errors pass through", () => {
    const fast = record(timeout(map(delay(50), () => "fast"), 100));
    vi.advanceTimersByTime(50);
    expect(fast.log)
      .toEqual([["ok", "fast"]]);
    vi.advanceTimersByTime(100);
    expect(fast.log)
      .toEqual([["ok", "fast"]]);
    expect(record(timeout(fail("e"), 100)).log)
      .toEqual([["error", "e"]]);
  });

  test("timeout: at the same moment the limit wins, even when the task starts its timer later", () => {
    // The limit's timer starts first, so the tie goes to the limit. The task's second timer starts
    // at 50 ms but is due at 100 ms too.
    const later = record(timeout(flatMap(delay(50), () => delay(50)), 100));
    const same = record(timeout(delay(100), 100));
    vi.advanceTimersByTime(100);
    expect(later.log)
      .toEqual([["error", expect.any(TimeoutError)]]);
    expect(same.log)
      .toEqual([["error", expect.any(TimeoutError)]]);
    expect(vi.getTimerCount())
      .toBe(0);
  });

  test("timeout: a scheduler that fires at once fails the task, which is never started", () => {
    // The limit fires before `timeout` returns, so the task must not start: no ReferenceError.
    const immediate: TimerScheduler = {
      schedule: (_milliseconds, action) => {
        action();
        return () => undefined;
      },
    };
    let started = false;
    const never = fromComputation<string, never>((ok) => {
      started = true;
      ok("late");
      return undefined;
    });
    const { log, cancel } = record(timeout(never, 100, immediate));
    expect(log)
      .toHaveLength(1);
    expect(log[0])
      .toEqual(["error", expect.any(TimeoutError)]);
    expect(started)
      .toBe(false);
    expect(() => cancel())
      .not.toThrow();
  });

  test("timeout: cancelling clears both timers", () => {
    const { log, cancel } = record(timeout(delay(1000), 100));
    cancel();
    vi.advanceTimersByTime(2000);
    expect(log)
      .toEqual([]);
    expect(vi.getTimerCount())
      .toBe(0);
  });
});

describe("fromPromise", () => {
  test("a rejection with no string form still settles, as an Error", async () => {
    const bare = Object.create(null) as object;
    await expect(toPromise(fromPromise(() => Promise.reject(bare))))
      .rejects.toMatchObject({ cause: bare });
  });

  test("starts the promise only when run, and settles with it", async () => {
    let started = 0;
    const task = fromPromise(async () => (started++, 1));
    expect(started)
      .toBe(0);
    await expect(toPromise(task))
      .resolves
      .toBe(1);
    const rejecting = fromPromise(async () => {
      throw "rejected";
    });
    await expect(toPromise(rejecting))
      .rejects
      .toMatchObject({ message: "rejected", cause: "rejected" });
  });

  test("cancelling aborts the signal, and the result is ignored", async () => {
    let signal: AbortSignal | undefined;
    const { log, cancel } = record(
      fromPromise((s) => {
        signal = s;
        return Promise.resolve("too late");
      }),
    );
    cancel();
    expect(signal?.aborted)
      .toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(log)
      .toEqual([]);
  });
});

describe("execution contract", () => {
  test("fromPromise calls its start once per run, not at creation", async () => {
    let starts = 0;
    const task = fromPromise(async () => ++starts);
    expect(starts)
      .toBe(0);
    await toPromise(task);
    await toPromise(task);
    expect(starts)
      .toBe(2);
  });

  test("map and flatMap functions run once per run, even with no ok handler", () => {
    let mapped = 0;
    const task = map(succeed(1), (n: number) => {
      mapped++;
      return n + 1;
    });
    run(task);
    run(task, { next: () => undefined });
    expect(mapped)
      .toBe(2);
  });

  test("toPromise starts the task when it is called", () => {
    let started = 0;
    const task = fromComputation<number>((ok) => (started++, ok(1)));
    void toPromise(task);
    expect(started)
      .toBe(1);
  });
});
