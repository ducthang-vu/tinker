// Virtual time, for tests: a TimerScheduler whose clock starts at 0 and moves only when the test
// moves it. Give it to `delay` and `timeout` (or to code that passes it on), then move time with
// `advanceBy` or `flush`: the actions due run at once, synchronously, in time order.
//
// - Actions due at the same time run in the order they were scheduled, as `setTimeout` runs them.
// - An action may schedule or cancel others; one it schedules within the time being advanced runs
//   in the same `advanceBy`.
// - Only timers are virtual. A step that waits on a Promise (`fromPromise`) still settles in a
//   microtask, so the test awaits it as usual.

import type { Cancel } from "../types/stream/stream.ts";
import type { TimerScheduler } from "../types/stream/timers.ts";

/** A TimerScheduler on a virtual clock, which a test moves by hand. */
export interface VirtualTimerScheduler extends TimerScheduler {
  /** The virtual time, in milliseconds: 0 at the start, moved only by `advanceBy` and `flush`. */
  readonly now: number;
  /** How many actions are scheduled and have not run or been cancelled. */
  readonly pending: number;
  /**
   * Move the clock forward by `milliseconds`, running each action due by then.
   *
   * @param milliseconds How far to move the clock, in milliseconds.
   * @throws {RangeError} When `milliseconds` is negative or NaN: the clock only moves forward.
   */
  advanceBy(milliseconds: number): void;
  /**
   * Run every scheduled action, those they schedule included, moving the clock to each one's
   * time. It does not return while actions keep scheduling more.
   */
  flush(): void;
}

/** An action waiting on the virtual clock. */
interface Scheduled {
  /** The virtual time it is due at. */
  readonly due: number;
  /** When it was scheduled, among the others: it breaks a tie between actions due together. */
  readonly order: number;
  readonly action: () => void;
}

/**
 * Whether `a` runs before `b`: the one due first, or, due together, the one scheduled first.
 *
 * @param a An action.
 * @param b Another action.
 * @returns A negative number when `a` runs first, a positive one when `b` does.
 */
function byTime(a: Scheduled, b: Scheduled): number {
  return a.due - b.due || a.order - b.order;
}

/**
 * A new scheduler on a virtual clock, at 0 with nothing scheduled.
 *
 * @example
 * ```ts
 * import { delay, run } from "@tinker/functional";
 * import { virtualTimers } from "@tinker/functional/testing";
 *
 * const timers = virtualTimers();
 * let done = false;
 * run(delay(1000, timers), { next: () => (done = true) });
 * timers.advanceBy(1000); // runs at once: done is now true
 * ```
 * @returns The scheduler, to pass to `delay`, `timeout`, or the code under test.
 */
export function virtualTimers(): VirtualTimerScheduler {
  const scheduled = new Set<Scheduled>();
  let now = 0;
  let count = 0;

  /**
   * Run, one at a time, the actions due by `until`, reading the queue again after each: an action
   * may schedule or cancel others.
   *
   * @param until The time up to which actions run.
   */
  const runUntil = (until: number): void => {
    const [next] = [...scheduled].filter((entry) => entry.due <= until)
      .sort(byTime);
    if (next === undefined) return;
    scheduled.delete(next);
    now = next.due;
    next.action();
    runUntil(until);
  };

  return {
    get now() {
      return now;
    },
    get pending() {
      return scheduled.size;
    },
    /**
     * Run `action` once, when the virtual clock reaches `milliseconds` from now.
     *
     * @param milliseconds How long to wait, in milliseconds: 0 or less, or NaN, is due now.
     * @param action What to run once the time has passed.
     * @returns A cancel function, which takes the action off the clock.
     */
    schedule(milliseconds: number, action: () => void): Cancel {
      const entry = { due: now + (milliseconds > 0 ? milliseconds : 0), order: count++, action };
      scheduled.add(entry);
      return () => scheduled.delete(entry);
    },
    /**
     * Move the clock forward by `milliseconds`, running each action due by then.
     *
     * @param milliseconds How far to move the clock, in milliseconds.
     * @throws {RangeError} When `milliseconds` is negative or NaN: the clock only moves forward.
     */
    advanceBy(milliseconds: number): void {
      if (!(milliseconds >= 0)) {
        throw new RangeError(`Virtual time moves forward only: cannot advance by ${milliseconds} ms`);
      }
      const until = now + milliseconds;
      runUntil(until);
      now = until;
    },
    /** Run every scheduled action, those they schedule included, in time order. */
    flush(): void {
      runUntil(Infinity);
    },
  };
}
