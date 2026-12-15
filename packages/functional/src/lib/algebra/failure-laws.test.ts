/*
 * The applicative laws on the failure cases, and the short-circuit checks: boxes and functions
 * that fail (None, Left, a failed Task or Stream), empty boxes, and generated errors. A failed
 * function or box ends `ap` where it is, so the box it would be applied to is never run.
 *
 * Tasks and streams here are sync sources, as in apply-laws.test.ts, so each run is compared
 * directly. Asynchronous failures are checked in async-laws.test.ts.
 */
import fc from "fast-check";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../types/either.ts";
import { isNone, None, Some, type Maybe } from "../types/maybe.ts";
import { Stream, subscribe } from "../types/stream/stream.ts";
import { fail, succeed, type Task } from "../types/stream/task.ts";
import { type ApplicativeUnderTest, applicativeLaws, type LawCheck } from "../testing/laws.ts";
import { ap, flatMap, map } from "./functor.ts";

const SEED = { seed: 2026 };

/** Runs every check of a law set; a failing check throws with its description. */
const runAll = (checks: readonly LawCheck[]): void => {
  for (const [, check] of checks) {
    check();
  }
};

/** What a stream delivers, in order: each item, then its end, as plain values. */
const logOf = (stream: Stream<unknown, unknown, unknown>): unknown[] => {
  const log: unknown[] = [];
  subscribe(stream, {
    next: (item) => log.push(["item", item]),
    end: (result) => log.push(["end", result]),
  });
  return log;
};

/** A stream of one successful item, then its end: the item monad's `of`. */
const one = (value: unknown): Stream<unknown, unknown, unknown> =>
  Stream.from<unknown, unknown, unknown>((sink) => {
    sink.next(Right.of(value));
    sink.end(Right.of(undefined));
  });

/** A stream of one failed item, then its end: a failure is an item, and the stream succeeds. */
const failedItem = (error: unknown): Stream<unknown, unknown, unknown> =>
  Stream.from<unknown, unknown, unknown>((sink) => {
    sink.next(Left.of(error));
    sink.end(Right.of(undefined));
  });

/** Generated values: numbers, strings, nulls and undefined, as the library treats them. */
const values = fc.oneof(fc.integer(), fc.string(), fc.constant(null), fc.constant(undefined));
/** Generated functions from a value to a value. */
const functions = fc.func(values);
/** Functions the laws apply, returning plain results so each law compares values. */
const wrap = (value: unknown): unknown => ({ wrapped: value });

describe("applicative laws with failing boxes and failing functions, generated", () => {
  test("Maybe: None and Some as values and as functions", () => {
    fc.assert(
      fc.property(
        fc.array(values, { maxLength: 4 }),
        fc.array(fc.option(values, { nil: undefined }), { maxLength: 4 }),
        fc.array(fc.option(functions, { nil: undefined }), { minLength: 1, maxLength: 3 }),
        (generated, maybes, generatedFunctions) => {
          runAll(applicativeLaws<Maybe<unknown>>({
            name: "Maybe",
            samples: [
              ...generated.map((value) => Some.of(value)),
              None.of<unknown>(),
              ...maybes.map((value) => (value === undefined ? None.of<unknown>() : Some.of(value))),
            ],
            functions: [
              None.of<(value: unknown) => unknown>(),
              Some.of(wrap),
              ...generatedFunctions.map((fn) =>
                (fn === undefined ? None.of<(value: unknown) => unknown>() : Some.of(fn))),
            ],
            values: generated,
            of: (value) => Some.of(value),
            map: (box, f) => map(box, f),
            ap: (ff, fa) => ap(ff as Maybe<(value: unknown) => unknown>, fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(a, b),
          }));
        },
      ),
      SEED,
    );
  });

  test("Either: Right and Left as values and as functions", () => {
    const eitherValue = fc.oneof(
      values.map((value) => Right.of<unknown, unknown>(value)),
      values.map((error) => Left.of<unknown, unknown>(error)),
    );
    const eitherFunction = fc.oneof(
      functions.map((fn) => Right.of<(value: unknown) => unknown, unknown>(fn)),
      values.map((error) => Left.of<unknown, (value: unknown) => unknown>(error)),
    );
    fc.assert(
      fc.property(
        fc.array(eitherValue, { maxLength: 4 }),
        fc.array(eitherFunction, { minLength: 1, maxLength: 3 }),
        fc.array(values, { maxLength: 4 }),
        (boxes, boxedFunctions, generated) => {
          runAll(applicativeLaws<Either<unknown, unknown>>({
            name: "Either",
            samples: boxes,
            functions: [Right.of<(value: unknown) => unknown, unknown>(wrap), ...boxedFunctions],
            values: generated,
            of: (value) => Right.of<unknown, unknown>(value),
            map: (box, f) => map(box, f),
            ap: (ff, fa) => ap(ff as Either<(value: unknown) => unknown, unknown>, fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(a, b),
          }));
        },
      ),
      SEED,
    );
  });

  test("Array: empty and non-empty arrays of values and of functions", () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(values, { maxLength: 3 }), { maxLength: 4 }),
        fc.array(fc.array(functions, { maxLength: 3 }), { minLength: 1, maxLength: 3 }),
        fc.array(values, { maxLength: 4 }),
        (boxes, functionLists, generated) => {
          runAll(applicativeLaws<unknown[]>({
            name: "Array",
            samples: [[], ...boxes],
            functions: [[], ...functionLists],
            values: generated,
            of: (value) => [value],
            map: (box, f) => map(box, f),
            ap: (ff, fa) => ap(ff as ((value: unknown) => unknown)[], fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(a, b),
          }));
        },
      ),
      SEED,
    );
  });

  test("Task: succeeding and failing tasks, as values and as functions", () => {
    const taskValue = fc.oneof(
      values.map((value) => succeed(value) as Task<unknown, unknown>),
      values.map((error) => fail(error) as Task<unknown, unknown>),
    );
    const taskFunction = fc.oneof(
      functions.map((fn) => succeed(fn) as Task<unknown, unknown>),
      values.map((error) => fail(error) as Task<unknown, unknown>),
    );
    fc.assert(
      fc.property(
        fc.array(taskValue, { maxLength: 4 }),
        fc.array(taskFunction, { minLength: 1, maxLength: 3 }),
        fc.array(values, { maxLength: 4 }),
        (boxes, boxedFunctions, generated) => {
          runAll(applicativeLaws<Task<unknown, unknown>>({
            name: "Task",
            samples: boxes,
            functions: [succeed(wrap) as Task<unknown, unknown>, ...boxedFunctions],
            values: generated,
            of: (value) => succeed(value) as Task<unknown, unknown>,
            map: (box, f) => map(box, f) as Task<unknown, unknown>,
            ap: (ff, fa) => ap(
              ff as Task<(value: unknown) => unknown>,
              fa as Task<unknown>,
            ) as Task<unknown, unknown>,
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(logOf(a), logOf(b)),
          }));
        },
      ),
      SEED,
    );
  });

  test("Stream: items that succeed or fail, as values and as functions, including empty streams", () => {
    const streamValue = fc.oneof(
      values.map((value) => one(value) as Stream<unknown, unknown, unknown>),
      values.map((error) => failedItem(error) as Stream<unknown, unknown, unknown>),
      fc.constant(Stream.from<unknown, unknown, unknown>((sink) => sink.end(Right.of(undefined)))),
    );
    const streamFunction = fc.oneof(
      functions.map((fn) => one(fn) as Stream<unknown, unknown, unknown>),
      values.map((error) => failedItem(error) as Stream<unknown, unknown, unknown>),
    );
    fc.assert(
      fc.property(
        fc.array(streamValue, { maxLength: 4 }),
        fc.array(streamFunction, { minLength: 1, maxLength: 3 }),
        fc.array(values, { maxLength: 4 }),
        (boxes, boxedFunctions, generated) => {
          runAll(applicativeLaws<Stream<unknown, unknown, unknown>>({
            name: "Stream",
            samples: boxes,
            functions: [one(wrap) as Stream<unknown, unknown, unknown>, ...boxedFunctions],
            values: generated,
            of: (value) => one(value) as Stream<unknown, unknown, unknown>,
            map: (box, f) => map(box, f) as Stream<unknown, unknown, unknown>,
            ap: (ff, fa) => ap(ff as Stream<(value: unknown) => unknown, unknown, unknown>, fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(logOf(a), logOf(b)),
          }));
        },
      ),
      SEED,
    );
  });
});

describe("a failed box short-circuits flatMap", () => {
  test("Maybe and Either: a None or a Left never runs the step", () => {
    let steps = 0;
    const step = (value: unknown): Maybe<unknown> => {
      steps += 1;
      return Some.of(value);
    };
    expect(isNone(flatMap(None.of<unknown>(), step)))
      .toBe(true);
    expect(flatMap(Left.of<string, unknown>("e"), (value: unknown) => {
      steps += 1;
      return Right.of<unknown, string>(value);
    }))
      .toEqual(Left.of("e"));
    expect(steps)
      .toBe(0);
  });
});

describe("a failed function or box short-circuits ap", () => {
  test("Maybe: a None function skips the value, and a None value skips the function", () => {
    let calls = 0;
    const counted = (value: unknown): unknown => {
      calls += 1;
      return value;
    };
    expect(isNone(ap(None.of<(value: unknown) => unknown>(), Some.of(1))))
      .toBe(true);
    expect(isNone(ap(Some.of(counted), None.of<unknown>())))
      .toBe(true);
    expect(calls)
      .toBe(0);
    expect(isNone(ap(Some.of(counted), Some.of(1))))
      .toBe(false);
    expect(calls)
      .toBe(1);
  });

  test("Either: a Left function or value ends ap with its own Left, and the other is not applied", () => {
    const boom = (): unknown => {
      throw new Error("applied");
    };
    // A Right holding a function that throws, applied to a Left: the Left comes back, no throw.
    expect(ap(Right.of<(value: unknown) => unknown, string>(boom), Left.of<string, unknown>("e")))
      .toEqual(Left.of("e"));
    // A Left function is the first failure: the Left value after it is not examined.
    expect(ap(Left.of<string, (value: unknown) => unknown>("first"), Left.of<string, unknown>("second")))
      .toEqual(Left.of("first"));
    expect(ap(Left.of<string, (value: unknown) => unknown>("first"), Right.of<unknown, string>(1)))
      .toEqual(Left.of("first"));
  });

  test("Array: an empty function list applies nothing, and an empty value list gives nothing", () => {
    let calls = 0;
    const counted = (value: unknown): unknown => {
      calls += 1;
      return value;
    };
    expect(ap([] as ((value: unknown) => unknown)[], [1, 2]))
      .toEqual([]);
    expect(ap([counted], [] as unknown[]))
      .toEqual([]);
    expect(calls)
      .toBe(0);
  });

  test("Task: a failed function task never runs the task it is applied to", () => {
    let ran = 0;
    const counted = Stream.from<unknown, unknown, unknown>((sink) => {
      ran += 1;
      sink.end(Right.of(1));
    }) as Task<unknown, unknown>;
    expect(logOf(ap(fail("first") as Task<(value: unknown) => unknown, unknown>, counted)))
      .toEqual([["item", Left.of("first")], ["end", Right.of(undefined)]]);
    expect(ran)
      .toBe(0);
    // A failed value after a succeeding function: the failure is the end, and the function ran.
    let applied = 0;
    const succeedingFunction = succeed((value: unknown) => {
      applied += 1;
      return value;
    }) as Task<(value: unknown) => unknown, unknown>;
    expect(logOf(ap(succeedingFunction, fail("second") as Task<unknown, unknown>)))
      .toEqual([["item", Left.of("second")], ["end", Right.of(undefined)]]);
    expect(applied)
      .toBe(0);
    expect(logOf(ap(succeedingFunction, succeed(1) as Task<unknown, unknown>)))
      .toEqual([["item", Right.of(1)], ["end", Right.of(undefined)]]);
    expect(applied)
      .toBe(1);
  });

  test("Stream: a failed function stream never subscribes to the stream it is applied to", () => {
    let subscribed = 0;
    const counted = Stream.from<unknown, unknown, unknown>((sink) => {
      subscribed += 1;
      sink.end(Right.of(1));
    });
    expect(logOf(ap(failedItem("first") as Stream<(value: unknown) => unknown, unknown, unknown>, counted)))
      .toEqual([["item", Left.of("first")], ["end", Right.of(undefined)]]);
    expect(subscribed)
      .toBe(0);
  });

  test("property: for every generated error, a failed function skips the box it would apply", () => {
    fc.assert(
      fc.property(values, (error) => {
        let ran = 0;
        const counted = Stream.from<unknown, unknown, unknown>((sink) => {
          ran += 1;
          sink.end(Right.of(1));
        });
        const failed = failedItem(error) as Stream<(value: unknown) => unknown, unknown, unknown>;
        expect(logOf(ap(failed, counted)))
          .toEqual([["item", Left.of(error)], ["end", Right.of(undefined)]]);
        expect(ran)
          .toBe(0);
        const failedFunction = Left.of<unknown, (value: unknown) => unknown>(error);
        expect(ap(failedFunction, Right.of<unknown, unknown>(1)))
          .toEqual(Left.of(error));
        expect(isNone(ap(None.of<(value: unknown) => unknown>(), Some.of(error))))
          .toBe(true);
      }),
      SEED,
    );
  });
});
