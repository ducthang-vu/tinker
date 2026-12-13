// Task<T, E>: one value, later, or a failure. A lazy, cancellable Promise.
//
// A Task is a stream with exactly one item, and then its end. The item is the outcome: an
// `Either<T, E>`, a Right with the value, or a Left with the failure. The end is
// `Right(undefined)`.
// So a task is a stream: it runs with `run` and `subscribe`, and `map`, `flatMap` and `ap` act on
// its item. A map or a flatMap into a task keeps the one item, so its type stays a Task. A filter,
// a scan, or a flatMap into a stream that is not a task can change the count, and gives a Stream.
//
//   const cancel = run(
//     flatMap(fromPromise((signal) => fetch(url, { signal })), (response) =>
//       fromPromise(() => response.json())),
//     { next: render, error: showError },
//   );
//
// - Lazy and repeatable: nothing happens until `run`, and each run calls the computation again, so
//   the same task can be run again (e.g. retried). `toPromise` is the exception: it starts the task
//   when it is called, because a Promise cannot wait.
// - Cancellable: `run` returns a cancel function, which stops the step that is running (clears a
//   timer, aborts a fetch through its AbortSignal). After cancelling, no callback is called.
// - A failure is a value, an `E`, `Error` by default. Anything a task's computation throws
//   becomes an Error (wrapped, keeping the original as its `cause`, if it was not one).
//
// Running a task: its value (or its failure) is the stream's one item, so the value goes to `next`
// and a failure to `error`. `ok` is called with the end, which is always `undefined` for a task.
//
// Timers are tasks too: `delay(ms)`, and `timeout(task, ms)`.

import { flatMap } from "../functor/functor.ts";
import { type Either, Left, Right, toError } from "../monad/either.ts";
import { OUTCOME, type Outcome } from "../monad/outcome.ts";
import { type Cancel, run as runStream, Stream } from "./stream.ts";

/**
 * A stream with exactly one item, its outcome, and then an end. The brand is for the types only:
 * a declaration with no runtime value. `map`, `flatMap` and `ap` keep it when they keep one item.
 */
declare const oneItem: unique symbol;

/** A task: a stream with one item, the outcome, which is its value or its failure. */
export interface Task<T, E = Error> extends Stream<T, void, E> {
  /** The brand: this stream has exactly one item. Type-only. */
  readonly [oneItem]: true;
}

/** What to do with a task's outcome: the value to `next`, a failure to `error`. */
export interface TaskHandlers<T, E = Error> {
  /** Called with the value when the task succeeds. */
  readonly next?: (value: T) => void;
  /** Without it, a failure is reported as unhandled, so it is never silently lost. */
  readonly error?: (error: E) => void;
}

/**
 * How a task does its work: call `ok` or `error` once (later, or right away), and return how to
 * cancel it, if it can be.
 */
export type TaskComputation<T, E> = (
  ok: (value: T) => void,
  error: (error: E) => void,
) => Cancel | void;

/** The error of a task that took longer than its `timeout`. */
export class TimeoutError extends Error {
  /**
   * The error for a task that ran past its limit.
   *
   * @param milliseconds The limit the task ran past, in milliseconds.
   */
  constructor(readonly milliseconds: number) {
    super(`Task timed out after ${milliseconds} ms`);
    this.name = "TimeoutError";
  }
}

/**
 * A stream with one item, as a task. Casts only the type: the stream has the item it is given.
 *
 * @param stream A stream that delivers exactly one item, then ends with `Right(undefined)`.
 * @returns The same stream, typed as a task.
 */
function asTask<T, E>(stream: Stream<T, void, E>): Task<T, E> {
  return stream as Task<T, E>;
}

/**
 * A task doing `computation` when it is run. What it throws becomes a failure, an Error: hence
 * `E | Error`.
 *
 * @param computation How the task calls `ok` or `error`, and how to cancel it.
 * @returns A task that runs `computation` each time it is run.
 */
export function fromComputation<T, E = Error>(
  computation: TaskComputation<T, E>,
): Task<T, E | Error> {
  return asTask(Stream.from<T, void, E>((sink) =>
    computation(
      (value) => {
        sink.next(Right.of<T, E>(value));
        sink.end(Right.of<void, E>(undefined));
      },
      (error) => {
        sink.next(Left.of<E, T>(error));
        sink.end(Right.of<void, E>(undefined));
      },
    )));
}

/**
 * A task that succeeds with `value`.
 *
 * @param value The value the task succeeds with.
 * @returns A task that succeeds with `value`.
 */
export function succeed<T>(value: T): Task<T, never> {
  // Nothing in the stream can throw, so it never ends with an Error: the cast only narrows E.
  return asTask(Stream.from<T, void, never>((sink) => {
    sink.next(Right.of<T, never>(value));
    sink.end(Right.of<void, never>(undefined));
  }) as Stream<T, void, never>);
}

/**
 * A task that fails with `error`.
 *
 * @param error The error the task fails with.
 * @returns A task that fails with `error`.
 */
export function fail<E>(error: E): Task<never, E> {
  // Nothing in the stream can throw, so it never ends with an Error: the cast only narrows E.
  return asTask(Stream.from<never, void, E>((sink) => {
    sink.next(Left.of<E, never>(error));
    sink.end(Right.of<void, E>(undefined));
  }) as Stream<never, void, E>);
}

/**
 * A task running the promise `start` returns. `start` is called only when the task runs, and
 * receives an AbortSignal that is aborted on cancel. A rejection becomes a failure, an Error.
 *
 * @param start Makes the promise. It receives a signal that is aborted when the task is cancelled.
 * @returns A task that succeeds with the promise's value, or fails with its rejection.
 */
export function fromPromise<T>(start: (signal: AbortSignal) => PromiseLike<T>): Task<T, Error> {
  return fromComputation<T, Error>((ok, error) => {
    const controller = new AbortController();
    Promise.resolve(start(controller.signal))
      .then(ok, (reason) => error(toError(reason)));
    return () => controller.abort();
  });
}

/** The longest wait `setTimeout` supports. Browsers and Node run a longer one at once. */
const MAX_WAIT = 2 ** 31 - 1;

/**
 * A task that succeeds after `milliseconds`. Cancelling clears the timer. A wait longer than
 * `setTimeout` supports is split into chunks, each one a timer, so it still takes the full time.
 *
 * @param milliseconds How long to wait, in milliseconds.
 * @returns A task that succeeds once the time has passed.
 */
export function delay(milliseconds: number): Task<void, Error> {
  return milliseconds > MAX_WAIT
    ? flatMap(wait(MAX_WAIT), () => delay(milliseconds - MAX_WAIT))
    : wait(milliseconds);
}

/**
 * A task that succeeds after one timer of `milliseconds`, within the range `setTimeout` supports.
 *
 * @param milliseconds How long to wait, in milliseconds.
 * @returns A task that succeeds once the time has passed.
 */
function wait(milliseconds: number): Task<void, Error> {
  return fromComputation<void, Error>((ok) => {
    const timer = setTimeout(() => ok(undefined), milliseconds);
    return () => clearTimeout(timer);
  });
}

/**
 * `task`, failing with a TimeoutError if it takes longer than `milliseconds` (and cancelled).
 *
 * @param task The task to limit.
 * @param milliseconds The limit, in milliseconds.
 * @returns A task with the outcome of `task`, or a TimeoutError when it runs past the limit.
 */
export function timeout<T, E>(task: Task<T, E>, milliseconds: number): Task<T, E | Error> {
  return fromComputation<T, E | Error>((ok, error) => {
    const cancelTimer = runStream(delay(milliseconds), {
      next: () => {
        cancelTask();
        error(new TimeoutError(milliseconds));
      },
    });
    const cancelTask = runStream(task, {
      next: (value) => {
        cancelTimer();
        ok(value);
      },
      error: (reason) => {
        cancelTimer();
        error(reason);
      },
    });
    return () => {
      cancelTimer();
      cancelTask();
    };
  });
}

/**
 * Run the task as a Promise. A Promise itself cannot be cancelled, so `signal` stands in for the
 * cancel function: aborting it cancels the task and rejects the promise with the signal's reason.
 * A signal that is already aborted rejects the promise without running the task. Aborting after the
 * task has settled does nothing.
 *
 * @param task The task to run.
 * @param signal Cancels the task when it is aborted. Without one, the task cannot be cancelled.
 * @returns A promise of the task's value, rejected with its failure or with the abort's reason.
 */
export function toPromise<T, E>(
  task: Task<T, E>,
  signal: AbortSignal = new AbortController().signal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    // The listener is added before the task starts, so a settle, even a synchronous one, removes
    // it. Until the task's cancel function exists, aborting does nothing to the task; the check
    // after the start cancels it if the signal was aborted meanwhile.
    let cancel: Cancel = () => {};
    const abort = () => {
      cancel();
      reject(signal.reason);
    };
    const settle = <A>(done: (value: A) => void) => (value: A) => {
      signal.removeEventListener("abort", abort);
      done(value);
    };
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    cancel = runStream(task, { next: settle(resolve), error: settle(reject) });
    if (signal.aborted) {
      cancel();
    }
  });
}

/**
 * A task from any outcome: a Continue succeeds with its value, and a Halt fails with its reason.
 *
 * @param outcome Any value that implements the outcome protocol.
 * @returns A task that succeeds with the value, or fails with the reason.
 */
export function createTask<T, E>(outcome: Outcome<T, E>): Task<T, E> {
  const form = outcome[OUTCOME]();
  return form.kind === "continue" ? succeed(form.value) : fail(form.reason);
}
