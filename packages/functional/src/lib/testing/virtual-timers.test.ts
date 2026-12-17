import { describe, expect, test } from "vitest";
import { flatMap, map } from "../algebra/functor.ts";
import { run } from "../types/stream/stream.ts";
import { delay, TimeoutError, timeout, type Task } from "../types/stream/task.ts";
import { virtualTimers } from "./virtual-timers.ts";

/**
 * Runs `task` and records what it gives.
 *
 * @param task The task to run.
 * @returns What it gave so far, and its cancel function.
 */
function record<T>(task: Task<T, unknown>) {
  const log: unknown[] = [];
  const cancel = run(task, {
    next: (value) => log.push(["ok", value]),
    error: (reason) => log.push(["error", reason]),
  });
  return { log, cancel };
}

describe("virtualTimers", () => {
  test("starts at 0 with nothing scheduled, and moves only when advanced", () => {
    const timers = virtualTimers();
    expect([timers.now, timers.pending])
      .toEqual([0, 0]);
    timers.advanceBy(250);
    expect(timers.now)
      .toBe(250);
  });

  test("advanceBy runs the actions due by then, and leaves the later ones", () => {
    const timers = virtualTimers();
    const ran: string[] = [];
    timers.schedule(100, () => ran.push("at 100"));
    timers.schedule(300, () => ran.push("at 300"));
    timers.advanceBy(99);
    expect(ran)
      .toEqual([]);
    timers.advanceBy(1);
    expect([ran, timers.now, timers.pending])
      .toEqual([["at 100"], 100, 1]);
    timers.advanceBy(500);
    expect([ran, timers.now, timers.pending])
      .toEqual([["at 100", "at 300"], 600, 0]);
  });

  test("runs actions in time order, and those due together in the order they were scheduled", () => {
    const timers = virtualTimers();
    const ran: string[] = [];
    timers.schedule(200, () => ran.push("b, at 200"));
    timers.schedule(100, () => ran.push("a, at 100"));
    timers.schedule(200, () => ran.push("c, at 200"));
    timers.advanceBy(200);
    expect(ran)
      .toEqual(["a, at 100", "b, at 200", "c, at 200"]);
  });

  test("an action sees the clock at its own time", () => {
    const timers = virtualTimers();
    const seen: number[] = [];
    timers.schedule(40, () => seen.push(timers.now));
    timers.schedule(70, () => seen.push(timers.now));
    timers.advanceBy(100);
    expect(seen)
      .toEqual([40, 70]);
  });

  test("a wait of 0 or less, or NaN, is due now", () => {
    const timers = virtualTimers();
    const ran: number[] = [];
    [0, -5, Number.NaN].forEach((wait) => timers.schedule(wait, () => ran.push(wait)));
    timers.advanceBy(0);
    expect(ran)
      .toEqual([0, -5, Number.NaN]);
  });

  test("cancelling takes an action off the clock", () => {
    const timers = virtualTimers();
    const ran: string[] = [];
    const cancel = timers.schedule(100, () => ran.push("cancelled"));
    timers.schedule(100, () => ran.push("kept"));
    cancel();
    expect(timers.pending)
      .toBe(1);
    timers.advanceBy(100);
    expect(ran)
      .toEqual(["kept"]);
  });

  test("an action may schedule more: those due within the advance run in it", () => {
    const timers = virtualTimers();
    const ran: string[] = [];
    timers.schedule(10, () => {
      ran.push("first");
      timers.schedule(10, () => ran.push("second, at 20"));
      timers.schedule(100, () => ran.push("third, at 110"));
    });
    timers.advanceBy(50);
    expect([ran, timers.pending])
      .toEqual([["first", "second, at 20"], 1]);
  });

  test("an action may cancel one due at the same advance", () => {
    const timers = virtualTimers();
    const ran: string[] = [];
    let cancelLater = (): void => undefined;
    timers.schedule(10, () => cancelLater());
    cancelLater = timers.schedule(20, () => ran.push("cancelled"));
    timers.advanceBy(30);
    expect(ran)
      .toEqual([]);
  });

  test("advanceBy refuses to move the clock back, or by NaN", () => {
    const timers = virtualTimers();
    [-1, Number.NaN].forEach((milliseconds) => {
      expect(() => timers.advanceBy(milliseconds))
        .toThrow(new RangeError(
          `Virtual time moves forward only: cannot advance by ${milliseconds} ms`,
        ));
    });
    expect(timers.now)
      .toBe(0);
  });

  test("flush runs every action, those they schedule included, and stops the clock at the last", () => {
    const timers = virtualTimers();
    const ran: number[] = [];
    timers.schedule(500, () => ran.push(timers.now));
    timers.schedule(100, () => timers.schedule(1000, () => ran.push(timers.now)));
    timers.flush();
    expect([ran, timers.now, timers.pending])
      .toEqual([[500, 1100], 1100, 0]);
    timers.flush();
    expect(timers.now)
      .toBe(1100);
  });
});

describe("virtualTimers with delay and timeout", () => {
  test("delay waits on the virtual clock, step after step", () => {
    const timers = virtualTimers();
    const { log } = record(flatMap(delay(100, timers), () => map(delay(50, timers), () => "done")));
    timers.advanceBy(149);
    expect(log)
      .toEqual([]);
    timers.advanceBy(1);
    expect(log)
      .toEqual([["ok", "done"]]);
  });

  test("cancelling a delay takes its timer off the clock", () => {
    const timers = virtualTimers();
    const { log, cancel } = record(delay(100, timers));
    cancel();
    timers.flush();
    expect([log, timers.pending])
      .toEqual([[], 0]);
  });

  test("timeout on the virtual clock: a slow task fails and is cancelled, a fast one wins", () => {
    const timers = virtualTimers();
    const slow = record(timeout(map(delay(1000, timers), () => "slow"), 100, timers));
    const fast = record(timeout(map(delay(50, timers), () => "fast"), 100, timers));
    timers.advanceBy(100);
    expect(slow.log)
      .toEqual([["error", new TimeoutError(100)]]);
    expect(fast.log)
      .toEqual([["ok", "fast"]]);
    expect(timers.pending)
      .toBe(0);
  });

  test("timeout on the virtual clock: at the same moment the limit wins, as with setTimeout", () => {
    const timers = virtualTimers();
    const later = record(timeout(flatMap(delay(50, timers), () => delay(50, timers)), 100, timers));
    const same = record(timeout(delay(100, timers), 100, timers));
    timers.advanceBy(100);
    expect(later.log)
      .toEqual([["error", expect.any(TimeoutError)]]);
    expect(same.log)
      .toEqual([["error", expect.any(TimeoutError)]]);
  });

  test("a wait longer than setTimeout allows is one virtual timer", () => {
    const timers = virtualTimers();
    const longer = 2 ** 31 + 100;
    const { log } = record(map(delay(longer, timers), () => "done"));
    timers.advanceBy(longer - 1);
    expect(log)
      .toEqual([]);
    timers.advanceBy(1);
    expect(log)
      .toEqual([["ok", "done"]]);
  });
});
