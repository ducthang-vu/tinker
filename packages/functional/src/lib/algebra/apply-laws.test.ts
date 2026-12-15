/*
 * The applicative laws against every supported type, with property-based cases and custom AP
 * implementations.
 *
 * Timing and execution assumptions, which the laws rely on:
 * - Maybe, Either and arrays are values: `ap` is pure, and the laws compare results directly.
 * - Task and Stream are lazy and repeatable: building one runs nothing, and each run starts again.
 *   Here the laws run the streams synchronously, so each compared stream is a sync source (its
 *   items and end are delivered during `subscribe`). Asynchronous sources are checked in
 *   async-laws.test.ts, where settle order is generated.
 * - Stream `ap` runs the function's stream, then the value's stream, and the result is the
 *   value's stream applied to the function's result. Items keep that order.
 */
import fc from "fast-check";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../types/either.ts";
import { None, Some, type Maybe } from "../types/maybe.ts";
import { subscribe, Stream } from "../types/stream/stream.ts";
import { fail, succeed, type Task } from "../types/stream/task.ts";
import {
  type ApplicativeUnderTest,
  applicativeLaws,
  EDGE_VALUES,
  type LawCheck,
} from "../testing/laws.ts";
import { AP, ap, map, MAP } from "./functor.ts";

const SEED = { seed: 2026 };

/** Functions the laws apply, returning plain results so each law compares values. */
const wrap = (value: unknown): unknown => ({ wrapped: value });
const listed = (value: unknown): unknown => [value];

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

/** Generated values: numbers, strings, nulls and undefined, as the library treats them. */
const values = fc.oneof(fc.integer(), fc.string(), fc.constant(null), fc.constant(undefined));

describe("applicative laws on the library's types", () => {
  test("Stream: every law holds on each sample stream, including items that fail", () => {
    const one = (value: unknown) =>
      Stream.fromIterable([value]) as Stream<unknown, unknown, unknown>;
    const failedItem = Stream.from<unknown, unknown, unknown>((sink) => {
      sink.next(Left.of("bad"));
      sink.end(Right.of(undefined));
    });
    const streamLaws: ApplicativeUnderTest<Stream<unknown, unknown, unknown>> = {
      name: "Stream",
      samples: [
        ...EDGE_VALUES.map((value) => one(value)),
        failedItem,
        Stream.fromIterable([1, 2]),
      ],
      functions: [one(wrap), one(listed)],
      values: EDGE_VALUES,
      of: (value) => one(value),
      map: (stream, f) => map(stream, f),
      ap: (ff, fa) => ap(ff as Stream<(value: unknown) => unknown, unknown, unknown>, fa),
      f: wrap,
      equal: (a, b) => isDeepStrictEqual(logOf(a), logOf(b)),
    };
    runAll(applicativeLaws(streamLaws));
  });

  test("Maybe, Either, Task and arrays: the example suites pass with property-based samples", () => {
    fc.assert(
      fc.property(
        fc.array(values, { maxLength: 4 }),
        fc.array(fc.option(values, { nil: undefined }), { maxLength: 4 }),
        (generated, maybes) => {
          const maybeLaws: ApplicativeUnderTest<Maybe<unknown>> = {
            name: "Maybe",
            samples: [...generated.map((value) => Some.of(value)), None.of<unknown>(),
              ...maybes.map((value) =>
                (value === undefined ? None.of<unknown>() : Some.of(value))),
            ],
            functions: [Some.of(wrap), Some.of(listed)],
            values: generated,
            of: (value) => Some.of(value),
            map: (box, f) => map(box, f),
            ap: (ff, fa) => ap(ff as Maybe<(value: unknown) => unknown>, fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(a, b),
          };
          const eitherLaws: ApplicativeUnderTest<Either<unknown, string>> = {
            name: "Either",
            samples: [...generated.map((value) => Right.of<unknown, string>(value)),
              Left.of<string, unknown>("error")],
            functions: [Right.of<unknown, string>(wrap), Right.of<unknown, string>(listed)],
            values: generated,
            of: (value) => Right.of<unknown, string>(value),
            map: (box, f) => map(box, f),
            ap: (ff, fa) => ap(ff as Either<(value: unknown) => unknown, string>, fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(a, b),
          };
          const listLaws: ApplicativeUnderTest<unknown[]> = {
            name: "Array",
            samples: [[], generated, ...maybes.map((value) => [value])],
            functions: [[], [wrap], [wrap, listed]],
            values: generated,
            of: (value) => [value],
            map: (box, f) => map(box, f),
            ap: (ff, fa) => ap(ff as ((value: unknown) => unknown)[], fa),
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(a, b),
          };
          const taskLaws: ApplicativeUnderTest<Task<unknown, unknown>> = {
            name: "Task",
            samples: [...generated.map((value) => succeed(value) as Task<unknown, unknown>),
              fail("error") as Task<unknown, unknown>],
            functions: [
              succeed(wrap) as Task<unknown, unknown>,
              succeed(listed) as Task<unknown, unknown>,
            ],
            values: generated,
            of: (value) => succeed(value) as Task<unknown, unknown>,
            map: (task, f) => map(task, f) as Task<unknown, unknown>,
            ap: (ff, fa) => ap(
              ff as Task<(value: unknown) => unknown>,
              fa as Task<unknown>,
            ) as Task<unknown, unknown>,
            f: wrap,
            equal: (a, b) => isDeepStrictEqual(
              runOutcome(a),
              runOutcome(b),
            ),
          };
          runAll(applicativeLaws(maybeLaws));
          runAll(applicativeLaws(eitherLaws));
          runAll(applicativeLaws(listLaws));
          runAll(applicativeLaws(taskLaws));
        },
      ),
      SEED,
    );
  });
});

/** The outcome of a task, run synchronously: its value or its error, and nothing else. */
const runOutcome = (task: Task<unknown, unknown>): unknown => {
  const log = logOf(task as Stream<unknown, unknown, unknown>);
  return log.length === 1 ? log[0] : ["none", log.length];
};

/**
 * A custom applicative, structural: a class with `[MAP]` and `[AP]` and no base class. Its `of`
 * is the constructor, passed to the laws as `of`.
 */
class Identity<T> {
  constructor(readonly value: T) {}

  [MAP]<U>(f: (value: T) => U): Identity<U> {
    return new Identity(f(this.value));
  }

  [AP](fa: Identity<unknown>): Identity<unknown> {
    return new Identity((this.value as (value: unknown) => unknown)(fa.value));
  }
}

const identityLaws = (
  apply: (ff: Identity<unknown>, fa: Identity<unknown>) => Identity<unknown>,
): ApplicativeUnderTest<Identity<unknown>> => ({
  name: "Identity",
  samples: [...EDGE_VALUES.map((value) => new Identity(value))],
  functions: [new Identity(wrap), new Identity(listed)],
  values: EDGE_VALUES,
  of: (value) => new Identity(value),
  map: (box, f) => box[MAP](f),
  ap: apply,
  f: wrap,
  equal: (a, b) => isDeepStrictEqual(a, b),
});

/** `ap` on two Identity boxes: the function is applied through the AP protocol it implements. */
const applyThroughAp = (ff: Identity<unknown>, fa: Identity<unknown>): Identity<unknown> =>
  ap(ff as never, fa as never) as unknown as Identity<unknown>;

describe("a custom AP implementation", () => {
  test("a lawful custom type passes every applicative law, through ap and through [AP]", () => {
    runAll(applicativeLaws(identityLaws((ff, fa) => ff[AP](fa))));
    // Identity is not an Apply type, so the call through `ap` passes its boxes as `never`.
    runAll(applicativeLaws(identityLaws(applyThroughAp)));
  });

  test("property: a custom type holding generated values passes every applicative law", () => {
    fc.assert(
      fc.property(fc.array(values, { minLength: 1, maxLength: 5 }), (generated) => {
        runAll(applicativeLaws({
          ...identityLaws((ff, fa) => ff[AP](fa)),
          samples: generated.map((value) => new Identity(value)),
          values: generated,
        }));
      }),
      SEED,
    );
  });

  test("a broken custom ap fails the laws, with the law named in the failure", () => {
    const broken = identityLaws((_ff, fa) => fa);
    const failures = applicativeLaws(broken)
      .flatMap(([description, check]) => {
        try {
          check();
          return [];
        } catch {
          return [description];
        }
      });
    expect(failures.length)
      .toBeGreaterThan(0);
    // Returning the second box breaks the homomorphism law: ap(of(f), of(x)) is not of(f(x)).
    expect(failures.some((description) => description.includes("ap homomorphism")))
      .toBe(true);
  });
});

describe("the applicative laws with a generated AP on Maybe", () => {
  test("property: every law holds for generated Maybes and generated functions", () => {
    fc.assert(
      fc.property(
        fc.array(fc.option(values, { nil: undefined }), { minLength: 1, maxLength: 4 }),
        fc.func(values),
        (boxes, generatedFunction) => {
          runAll(applicativeLaws<Maybe<unknown>>({
            name: "Maybe",
            samples: boxes.map((value) => (value === undefined ? None.of() : Some.of(value))),
            functions: [Some.of(generatedFunction), Some.of(wrap)],
            values: boxes.map((value) => (value === undefined ? null : value)),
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
});

describe("Right and Some as Either and Maybe values in the laws", () => {
  test("an Either of a Right and a Left agrees with its Maybe counterpart on values", () => {
    const right = Right.of<number, string>(2);
    const some = Some.of(2);
    expect(ap(Right.of<(n: number) => number, string>((n) => n + 1), right))
      .toEqual(Right.of<number, string>(3));
    expect(ap(Some.of((n: number) => n + 1), some))
      .toEqual(Some.of(3));
  });
});
