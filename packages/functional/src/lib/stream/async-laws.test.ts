import fc from "fast-check";
import { describe, expect, test, vi } from "vitest";
import { flatMap, map } from "../functor/functor.ts";
import { type Either, Left, Right } from "../monad/either.ts";
import { match, use } from "../monad/monad.ts";
import { type Cancel, run, Stream, type StreamSink, subscribe } from "./stream.ts";
import { fromComputation, type Task, timeout, TimeoutError, delay } from "./task.ts";

/*
 * Property tests for asynchronous Tasks and Streams. The generated tasks in task.test.ts and
 * stream.test.ts settle during the check; here each asynchronous step waits for the test to fire
 * it, so the order the steps settle in is generated too. Outcomes must not depend on that order,
 * and a cancel must leave the stream grammar intact: items, then at most one end, nothing after a
 * cancel.
 */

const SEED = { seed: 2026 };

/** Run a task and record what its subscriber is told: each value or failure, in order. */
function record<T, E>(task: Task<T, E>) {
  const log: unknown[] = [];
  const cancel: Cancel = run(task, {
    next: (value) => log.push(["ok", value]),
    error: (error) => log.push(["error", error]),
  });
  return { log, cancel };
}

/**
 * Steps the test fires by hand. A task lifted here settles only when its step is fired, and a
 * cancel removes the step, so the order in which steps fire is the timing of the whole run.
 */
class Mailbox {
  private readonly steps: (() => void)[] = [];

  /** How many steps were started. */
  started = 0;

  /** How many times a step's cleanup ran. Each started step is cleaned up exactly once. */
  cancelled = 0;

  /** The number of steps waiting to fire. */
  get size(): number {
    return this.steps.length;
  }

  /**
   * A task that settles with `outcome` when its step fires.
   *
   * @param outcome The Either the task settles with.
   * @returns A task that settles with `outcome` when its step is fired.
   */
  readonly lift = <T, E>(outcome: Either<T, E>): Task<T, E | Error> =>
    fromComputation<T, E>((ok, error) => {
      this.started++;
      const step = () =>
        use(outcome, {
          Right: (value) => ok(value),
          Left: (reason) => error(reason),
        });
      this.steps.push(step);
      return () => {
        this.cancelled++;
        // A step that already fired is not waiting: its cleanup finds nothing to remove.
        const waiting = this.steps.indexOf(step);
        if (waiting !== -1) {
          this.steps.splice(waiting, 1);
        }
      };
    });

  /**
   * Fire one waiting step. `pick` is taken modulo the number waiting, so any number names one.
   *
   * @param pick Which waiting step to fire.
   */
  fire(pick: number): void {
    const [step] = this.steps.splice(pick % this.steps.length, 1);
    step?.();
  }
}

/** Makes a task from an Either: either now, or when the mailbox fires its step. */
type Lift = <T, E>(outcome: Either<T, E>) => Task<T, E | Error>;

/** A task built from a way of making tasks. */
type Build = (lift: Lift) => Task<unknown, unknown>;

/** The Either lifted at once: the synchronous reference. */
const now: Lift = <T, E>(outcome: Either<T, E>): Task<T, E | Error> =>
  fromComputation<T, E>((ok, error) => use(outcome, { Right: ok, Left: error }));

/** Run `build` with every step settling at once: its reference outcome. */
function settleNow(build: Build) {
  return record(build(now)).log;
}

/**
 * Run `build` with its steps settling in the order `picks` names, and `cancelAfter` steps fired
 * (if the run is not over by then) it is cancelled.
 *
 * @param build The task to run.
 * @param picks The order steps fire in: each pick is taken modulo the number waiting.
 * @param cancelAfter How many steps to fire before cancelling.
 * @returns What the subscriber was told, and the mailbox the steps came from.
 */
function settleLater(build: Build, picks: readonly number[], cancelAfter = Infinity) {
  const box = new Mailbox();
  const { log, cancel } = record(build(box.lift));
  for (let fired = 0; box.size > 0; fired++) {
    if (fired === cancelAfter) {
      cancel();
      break;
    }
    box.fire(picks[fired % picks.length]!);
  }
  return { log, box };
}

const values = fc.anything({ maxDepth: 2 });
const outcomes = fc.oneof(
  values.map((value) => Right.of<unknown, unknown>(value)),
  values.map((error) => Left.of<unknown, unknown>(error)),
);
/** A function from values to outcomes: the step of a bind. Deterministic for each input. */
const steps = fc.func(outcomes);
const picks = fc.array(fc.nat(), { minLength: 1, maxLength: 8 });

describe("monad laws with asynchronous steps", () => {
  /** The outcome must not depend on when the steps settle: check `lhs` timed, against `rhs` now. */
  function expectSameOutcome(lhs: Build, rhs: Build, lhsPicks: readonly number[]) {
    expect(settleLater(lhs, lhsPicks).log)
      .toEqual(settleNow(rhs));
  }

  test("left identity: binding a settled value is applying the function, however it settles", () => {
    fc.assert(
      fc.property(values, steps, picks, (value, f, order) => {
        const lhs: Build = (lift) => flatMap(lift(Right.of(value)), (x) => lift(f(x)));
        const rhs: Build = (lift) => lift(f(value));
        expectSameOutcome(lhs, rhs, order);
        expectSameOutcome(rhs, rhs, order);
      }),
      SEED,
    );
  });

  test("right identity: binding with `of` changes nothing, however the task settles", () => {
    fc.assert(
      fc.property(outcomes, picks, (outcome, order) => {
        const lhs: Build = (lift) => flatMap(lift(outcome), (x) => lift(Right.of(x)));
        const rhs: Build = (lift) => lift(outcome);
        expectSameOutcome(lhs, rhs, order);
      }),
      SEED,
    );
  });

  test("associativity: nested binds agree with grouped binds, however their steps settle", () => {
    fc.assert(
      fc.property(outcomes, steps, steps, picks, picks, (m, f, g, order, other) => {
        const lhs: Build = (lift) =>
          flatMap(flatMap(lift(m), (x) => lift(f(x))), (y) => lift(g(y)));
        const rhs: Build = (lift) =>
          flatMap(lift(m), (x) => flatMap(lift(f(x)), (y) => lift(g(y))));
        const expected = settleNow(lhs);
        expect(settleLater(lhs, order).log)
          .toEqual(expected);
        expect(settleLater(rhs, other).log)
          .toEqual(expected);
      }),
      SEED,
    );
  });
});

describe("cancelling asynchronous tasks", () => {
  test("cancelling at any step delivers nothing, or the whole outcome if it was already over", () => {
    fc.assert(
      fc.property(outcomes, steps, steps, picks, fc.nat({ max: 8 }), (m, f, g, order, at) => {
        const build: Build = (lift) =>
          flatMap(flatMap(lift(m), (x) => lift(f(x))), (y) => lift(g(y)));
        const expected = settleNow(build);
        const { log, box } = settleLater(build, order, at);
        if (log.length === 0) {
          // Cancelled before the end: the running step is cancelled, and it never delivers.
          expect(box.cancelled)
            .toBe(box.started);
        } else {
          expect(log)
            .toEqual(expected);
          // Every step that ran was cleaned up once, when it ended.
          expect(box.cancelled)
            .toBe(box.started);
        }
        expect(box.size)
          .toBe(0);
      }),
      SEED,
    );
  });
});

describe("the stream grammar under cancellation", () => {
  /** A step of a source: an item, its end, or the subscriber's cancel. */
  type Op
    = | { readonly kind: "next" | "end"; readonly outcome: Either<unknown, unknown> }
      | { readonly kind: "cancel" };

  const op: fc.Arbitrary<Op> = fc.oneof(
    fc.record({ kind: fc.constantFrom("next" as const, "end" as const), outcome: outcomes }),
    fc.record({ kind: fc.constant("cancel" as const) }),
  );

  /** How `map` changes an item: a success is transformed, a failure passes through. */
  function mapItem(outcome: Either<unknown, unknown>): Either<unknown, unknown> {
    return match(outcome, {
      Right: (value) => Right.of<unknown, unknown>(["mapped", value]),
      Left: (error) => Left.of<unknown, unknown>(error),
    });
  }

  test("items, then at most one end, nothing after a cancel, and the source is cancelled once", () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 12 }), fc.boolean(), (ops, mapped) => {
        let sink!: StreamSink<unknown, unknown, unknown>;
        let sourceCancels = 0;
        const source = Stream.from<unknown, unknown, unknown>((s) => {
          sink = s;
          return () => {
            sourceCancels++;
          };
        });
        const stream = mapped ? map(source, (item) => ["mapped", item]) : source;

        const log: unknown[] = [];
        const cancel = subscribe(stream, {
          next: (item) => log.push(["item", item]),
          end: (result) => log.push(["end", result]),
        });
        for (const step of ops) {
          if (step.kind === "cancel") {
            cancel();
          } else if (step.kind === "next") {
            sink.next(step.outcome);
          } else {
            sink.end(step.outcome);
          }
        }

        // The model: the first end or cancel closes the stream, and the source's cleanup runs once,
        // at that close.
        const expected: unknown[] = [];
        let finished = false;
        let expectedCancels = 0;
        for (const step of ops) {
          if (step.kind === "cancel") {
            if (!finished) {
              finished = true;
              expectedCancels++;
            }
          } else if (!finished) {
            if (step.kind === "next") {
              expected.push(["item", mapped ? mapItem(step.outcome) : step.outcome]);
            } else {
              finished = true;
              expectedCancels++;
              expected.push(["end", step.outcome]);
            }
          }
        }

        expect(log)
          .toEqual(expected);
        expect(sourceCancels)
          .toBe(expectedCancels);
      }),
      SEED,
    );
  });
});

describe("timeout races a task's timer", () => {
  test("the task wins when it is faster, and otherwise times out; either way no timer is left", () => {
    fc.assert(
      fc.property(fc.nat({ max: 50 }), fc.nat({ max: 50 }), (taskMs, limit) => {
        vi.useFakeTimers();
        try {
          const { log } = record(timeout(map(delay(taskMs), () => "done"), limit));
          // Run up to the task's own time: if it wins, the limit's timer must already be gone.
          vi.advanceTimersByTime(taskMs);
          if (taskMs < limit) {
            expect(log)
              .toEqual([["ok", "done"]]);
            expect(vi.getTimerCount())
              .toBe(0);
          }
          vi.advanceTimersByTime(100);
          if (taskMs >= limit) {
            // A tie goes to the limit: its timer was started first.
            expect(log)
              .toHaveLength(1);
            const [[kind, error]] = log as [[string, unknown]];
            expect(kind)
              .toBe("error");
            expect(error)
              .toBeInstanceOf(TimeoutError);
            expect((error as TimeoutError).milliseconds)
              .toBe(limit);
          }
          expect(vi.getTimerCount())
            .toBe(0);
        } finally {
          vi.useRealTimers();
        }
      }),
      SEED,
    );
  });
});
