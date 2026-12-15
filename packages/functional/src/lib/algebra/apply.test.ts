import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../types/either.ts";
import { None, Some, type Maybe } from "../types/maybe.ts";
import { run, Stream } from "../types/stream/stream.ts";
import { fail, succeed, type Task } from "../types/stream/task.ts";
import { EDGE_VALUES, applicativeLaws, type LawCheck, type ApplicativeUnderTest } from "../testing/laws.ts";
import { ap, flatMap, map } from "./functor.ts";

/** Functions the laws apply. They return plain results, so each law compares values, not boxes. */
const wrap = (value: unknown): unknown => ({ wrapped: value });
const listed = (value: unknown): unknown => [value];
const FUNCTIONS = [wrap, listed];

/** Runs every law check, so a failure shows its description. */
const runAll = (checks: readonly LawCheck[]): void => {
  for (const [description, check] of checks) {
    expect(check, description).not.toThrow();
  }
};

/** The outcome of a box run synchronously: "ok" with its value, or "error" with its error. */
const outcomeOf = (task: Task<unknown, unknown>): [string, unknown] => {
  const seen: [string, unknown][] = [];
  run(task, {
    next: (value) => seen.push(["ok", value]),
    error: (error) => seen.push(["error", error]),
  });
  return seen.length === 1 ? seen[0]! : ["none", undefined];
};

describe("ap on the built-in boxes", () => {
  test("Maybe: a Some applies its function to a Some, and a None on either side gives a None", () => {
    expect(ap(Some.of((n: number) => n + 1), Some.of(2)))
      .toEqual(Some.of(3));
    expect(ap(Some.of((n: number) => n + 1), None.of<number>()))
      .toEqual(None.of<number>());
    expect(ap(None.of<(n: number) => number>(), Some.of(2)))
      .toEqual(None.of<number>());
  });

  test("Either: a Left on either side is the first failure, in order", () => {
    const double = Right.of<(n: number) => number, string>((n: number) => n * 2);
    expect(ap(double, Right.of<number, string>(4)))
      .toEqual(Right.of<number, string>(8));
    expect(ap(double, Left.of<string, number>("bad")))
      .toEqual(Left.of("bad"));
    expect(ap(Left.of<string, (n: number) => number>("first"), Left.of<string, number>("second")))
      .toEqual(Left.of("first"));
  });

  test("arrays: each function applies to each value, in order", () => {
    expect(ap([(n: number) => n + 1, (n: number) => n * 10], [1, 2]))
      .toEqual([2, 3, 10, 20]);
    expect(ap([] as ((n: number) => number)[], [1, 2]))
      .toEqual([]);
    expect(ap([(n: number) => n], []))
      .toEqual([]);
  });

  test("streams: the function's stream runs first, then the value's, and the result is applied", () => {
    const applied = ap(succeed((n: number) => n + 1), succeed(4));
    expect(outcomeOf(applied))
      .toEqual(["ok", 5]);
    expect(outcomeOf(ap(fail("no function") as Task<(n: number) => number, string>, succeed(4))))
      .toEqual(["error", "no function"]);
    expect(outcomeOf(ap(succeed((n: number) => n), fail("no value") as Task<number, string>)))
      .toEqual(["error", "no value"]);
  });

  test("a value with no AP method, and not an array, cannot be applied", () => {
    expect(() => ap({} as Maybe<(n: number) => number>, Some.of(1)))
      .toThrow(
        "ap needs an apply: a value with the AP method, or an array",
      );
  });

  test("a stream is still a stream after ap", () => {
    expect(ap(succeed((n: number) => n), succeed(1)))
      .toBeInstanceOf(Stream);
  });
});

describe("the coherence of ap with flatMap", () => {
  test("Maybe: ap(mf, mx) is flatMap(mf, f => map(mx, f))", () => {
    const mf = Some.of((n: number) => n + 1) as Maybe<(n: number) => number>;
    const mx = Some.of(2) as Maybe<number>;
    expect(ap(mf, mx))
      .toEqual(flatMap(mf, (f) => map(mx, f)));
  });

  test("Either: ap(mf, mx) is flatMap(mf, f => map(mx, f))", () => {
    const mf = Right.of<(n: number) => number, string>((n: number) => n + 1);
    const mx = Left.of<string, number>("bad");
    expect(ap(mf, mx))
      .toEqual(flatMap(mf, (f) => map(mx, f)));
  });
});

const maybeLaws: ApplicativeUnderTest<Maybe<unknown>> = {
  name: "Maybe",
  samples: [...EDGE_VALUES.map((value) => Some.of(value) as Maybe<unknown>), None.of<unknown>()],
  functions: FUNCTIONS.map((fn) => Some.of(fn) as Maybe<unknown>),
  values: EDGE_VALUES,
  of: (value) => Some.of(value) as Maybe<unknown>,
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff as Maybe<(value: unknown) => unknown>, fa),
  f: wrap,
  equal: (a, b) => isDeepStrictEqual(a, b),
};

const eitherLaws: ApplicativeUnderTest<Either<unknown, string>> = {
  name: "Either",
  samples: [
    ...EDGE_VALUES.map((value) => Right.of<unknown, string>(value)),
    Left.of<string, unknown>("error"),
  ],
  functions: FUNCTIONS.map((fn) => Right.of<unknown, string>(fn)),
  values: EDGE_VALUES,
  of: (value) => Right.of<unknown, string>(value),
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff as Either<(value: unknown) => unknown, string>, fa),
  f: wrap,
  equal: (a, b) => isDeepStrictEqual(a, b),
};

const taskSamples = [
  ...EDGE_VALUES.map((value) => succeed(value) as Task<unknown, unknown>),
  fail("error") as Task<unknown, unknown>,
];
const taskEqual = (a: Task<unknown, unknown>, b: Task<unknown, unknown>): boolean =>
  isDeepStrictEqual(outcomeOf(a), outcomeOf(b));
const taskLaws: ApplicativeUnderTest<Task<unknown, unknown>> = {
  name: "Task",
  samples: taskSamples,
  functions: FUNCTIONS.map((fn) => succeed(fn) as Task<unknown, unknown>),
  values: EDGE_VALUES,
  of: (value) => succeed(value) as Task<unknown, unknown>,
  map: (box, f) => map(box, f) as Task<unknown, unknown>,
  ap: (ff, fa) => ap(
    ff as Task<(value: unknown) => unknown>,
    fa as Task<unknown>,
  ) as Task<unknown, unknown>,
  f: wrap,
  equal: taskEqual,
};

const listLaws: ApplicativeUnderTest<unknown[]> = {
  name: "Array",
  samples: [[], [1, null], [undefined], [...EDGE_VALUES.slice(0, 3)]],
  functions: [[], [wrap], [wrap, listed]],
  values: EDGE_VALUES,
  of: (value) => [value],
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff as ((value: unknown) => unknown)[], fa),
  f: wrap,
  equal: (a, b) => isDeepStrictEqual(a, b),
};

describe.each([
  ["Maybe", maybeLaws],
  ["Either", eitherLaws],
  ["Task", taskLaws],
  ["Array", listLaws],
] as const)("applicative laws of %s", (_name, laws) => {
  test("every applicative law holds", () => {
    runAll(applicativeLaws(laws as unknown as ApplicativeUnderTest<unknown>));
  });
});

describe("applicativeLaws with the default equality", () => {
  test("a Maybe of numbers passes without an equal, since isEqual compares Somes by value", () => {
    const numbers: ApplicativeUnderTest<Maybe<unknown>> = {
      ...maybeLaws,
      samples: [Some.of(1), Some.of(2), None.of<unknown>()],
      functions: [Some.of((n: unknown) => (typeof n === "number" ? n + 1 : 0))],
      values: [1, 2],
      f: (n) => (typeof n === "number" ? n * 2 : 0),
      equal: undefined,
    };
    runAll(applicativeLaws(numbers));
  });
});

describe("the data-last ap", () => {
  test("ap(fa) is a function of the box holding the function, as data-last map is", () => {
    const addOne = ap(Some.of(2));
    expect(addOne(Some.of((n: number) => n + 1)))
      .toEqual(Some.of(3));
    expect(ap(Right.of<number, string>(2))(Right.of<(n: number) => number, string>((n) => n * 5)))
      .toEqual(Right.of<number, string>(10));
    expect(ap([1, 2])([(n: number) => n * 10]))
      .toEqual([10, 20]);
  });
});
