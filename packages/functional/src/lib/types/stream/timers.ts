// What a timed task waits with: a TimerScheduler (the Strategy pattern). `delay` and `timeout`
// take one, so time is a dependency of the code that waits, not a global it reads.
//
// - defaultTimerScheduler waits with `setTimeout`, and is what a task uses when none is given.
// - A test passes a scheduler it controls instead, such as `virtualTimers()` from
//   `@tinker/functional/testing`, so timed code runs at once and without patching globals.

import type { Cancel } from "./stream.ts";

/**
 * Runs an action once, after a wait. What `delay` and `timeout` wait with. Actions due at the
 * same time run in the order they were scheduled: `timeout` relies on it.
 */
export interface TimerScheduler {
  /**
   * Run `action` once, after `milliseconds`.
   *
   * @param milliseconds How long to wait, in milliseconds. A wait of 0 or less, or NaN, is as
   * short as the scheduler allows.
   * @param action What to run once the time has passed.
   * @returns A cancel function: called before `action` ran, it stops `action` from running.
   */
  schedule(milliseconds: number, action: () => void): Cancel;
}

/** The longest wait `setTimeout` supports. Browsers and Node run a longer one at once. */
const MAX_WAIT = 2 ** 31 - 1;

/**
 * Wait with `setTimeout`, chunk by chunk: a wait longer than `setTimeout` supports is split into
 * timers of at most MAX_WAIT, each started when the one before fires.
 *
 * @param milliseconds How long is left to wait.
 * @param action What to run once the whole wait has passed.
 * @param onTimer Told the cancel function of each timer, as it is started.
 */
function waitInChunks(milliseconds: number, action: () => void, onTimer: (cancel: Cancel) => void) {
  const timer = setTimeout(
    () => (milliseconds > MAX_WAIT
      ? waitInChunks(milliseconds - MAX_WAIT, action, onTimer)
      : action()),
    Math.min(milliseconds, MAX_WAIT),
  );
  onTimer(() => clearTimeout(timer));
}

/**
 * The scheduler that waits with `setTimeout`: what `delay` and `timeout` use when they are given
 * none. A wait longer than `setTimeout` supports still takes its full time.
 */
export const defaultTimerScheduler: TimerScheduler = {
  /**
   * Run `action` once, after `milliseconds`, with `setTimeout`.
   *
   * @param milliseconds How long to wait, in milliseconds.
   * @param action What to run once the time has passed.
   * @returns A cancel function, which clears the timer that is running.
   */
  schedule(milliseconds, action) {
    // waitInChunks starts the first timer, and so sets this, before it returns.
    let cancelTimer!: Cancel;
    waitInChunks(milliseconds, action, (cancel) => (cancelTimer = cancel));
    return () => cancelTimer();
  },
};
