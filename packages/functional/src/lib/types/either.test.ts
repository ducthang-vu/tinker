import { inspect, isDeepStrictEqual } from "node:util";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { EDGE_VALUES, monadLaws, type MonadUnderTest } from "../testing/laws.ts";
import { attempt, Left, mapLeft, Right, toError, type Either, valueOrThrow } from "./either.ts";
import { ap, flatMap, map } from "../algebra/functor.ts";
import { isEqual } from "../core/equality.ts";
import { match } from "../core/match.ts";

const show = (e: Either<unknown, unknown>): string =>
  match(e, { Right: (value) => `right ${inspect(value)}`, Left: (error) => `left ${String(error)}` });

describe("Right and Left", () => {
  test("of builds each case, and match reads it", () => {
    expect(show(Right.of(1)))
      .toBe("right 1");
    expect(show(Left.of("e")))
      .toBe("left e");
  });
});

describe("map, flatMap and mapLeft, data-first and data-last", () => {
  test("map transforms a Right and keeps a Left", () => {
    expect(show(map(Right.of(2), (n: number) => n * 10)))
      .toBe("right 20");
    expect(show(map(Left.of("e"), (n: number) => n * 10)))
      .toBe("left e");
    expect(show(map((n: number) => n + 1)(Right.of(1))))
      .toBe("right 2");
  });

  test("flatMap chains a step that may fail", () => {
    const positive = (n: number) => (n > 0 ? Right.of<number, string>(n) : Left.of<string, number>("not positive"));
    expect(show(flatMap(Right.of(1), positive)))
      .toBe("right 1");
    expect(show(flatMap(Right.of(-1), positive)))
      .toBe("left not positive");
    expect(show(flatMap(Left.of("earlier"), positive)))
      .toBe("left earlier");
    expect(show(flatMap(positive)(Right.of(-1))))
      .toBe("left not positive");
  });

  test("mapLeft transforms a Left and keeps a Right", () => {
    expect(show(mapLeft(Left.of("e"), (error: string) => error.toUpperCase())))
      .toBe("left E");
    expect(show(mapLeft(Right.of(1), (error: string) => error.toUpperCase())))
      .toBe("right 1");
    expect(show(mapLeft((error: string) => error + "!")(Left.of("e"))))
      .toBe("left e!");
  });
});

describe("toError", () => {
  test("an Error is kept as it is, anything else is wrapped with its value as the cause", () => {
    const error = new Error("kept");
    expect(toError(error))
      .toBe(error);
    const wrapped = toError("text");
    expect(wrapped.message)
      .toBe("text");
    expect(wrapped.cause)
      .toBe("text");
  });

  test("every edge value becomes an Error, without throwing", () => {
    const errors = EDGE_VALUES.map((value) => toError(value));
    errors.forEach((error) => expect(error)
      .toBeInstanceOf(Error));
  });

  test("a value with no string form is still wrapped, with a fixed message", () => {
    const bare = Object.create(null) as object;
    const wrapped = toError(bare);
    expect(wrapped.message)
      .toBe("a value that cannot be converted to a string");
    expect(wrapped.cause)
      .toBe(bare);
    const broken = {
      toString: () => {
        throw new Error("no");
      },
    };
    expect(toError(broken).cause)
      .toBe(broken);
  });
});

describe("Either on every edge value", () => {
  const cases = EDGE_VALUES.map((value) => [inspect(value), value] as const);
  const unwrapRight = (e: Either<unknown, unknown>) =>
    match(e, { Right: (x) => x, Left: () => NOT_A_VALUE });
  const unwrapLeft = (e: Either<unknown, unknown>) =>
    match(e, { Right: () => NOT_A_VALUE, Left: (x) => x });

  test.each(cases)("a Right of %s is matched as a Right, and map with the identity keeps it", (_, value) => {
    expect(Object.is(unwrapRight(map(Right.of(value), (x: unknown) => x)), value))
      .toBe(true);
  });

  test.each(cases)("flatMap with Right.of keeps a Right of %s", (_, value) => {
    expect(Object.is(unwrapRight(flatMap(Right.of(value), Right.of)), value))
      .toBe(true);
  });

  test.each(cases)("map composes on a Right of %s", (_, value) => {
    const f = (x: unknown) => [x];
    const g = (x: unknown) => ({ wrapped: x });
    const once = unwrapRight(map(map(Right.of(value), f), g));
    const fused = unwrapRight(map(Right.of(value), (x: unknown) => g(f(x))));
    expect(isDeepStrictEqual(once, fused))
      .toBe(true);
  });

  test.each(cases)("a Left holding %s is not changed by map or flatMap", (_, value) => {
    expect(Object.is(unwrapLeft(map(Left.of(value), (x: unknown) => x)), value))
      .toBe(true);
    expect(Object.is(unwrapLeft(flatMap(Left.of(value), Right.of)), value))
      .toBe(true);
  });

  test.each(cases)("mapLeft with the identity keeps a Left holding %s", (_, value) => {
    expect(Object.is(unwrapLeft(mapLeft(Left.of(value), (x: unknown) => x)), value))
      .toBe(true);
  });

  test.each(cases)("a Right of a Right of %s equals another, and not a Left", (_, value) => {
    expect(isEqual(Right.of(Right.of(value)), Right.of(Right.of(value))))
      .toBe(true);
    expect(isEqual(Right.of(Right.of(value)), Left.of(value)))
      .toBe(false);
  });

  test.each(cases)("match tells a Right of %s from a Left of it", (_, value) => {
    expect(match(Right.of(value), { Right: () => "Right", Left: () => "Left" }))
      .toBe("Right");
    expect(match(Left.of(value), { Right: () => "Right", Left: () => "Left" }))
      .toBe("Left");
  });
});

/** A marker for "no value", since every edge value is a value. */
const NOT_A_VALUE: unknown = Symbol("not a value");

describe("valueOrThrow", () => {
  test("returns the value of a Right", () => {
    expect(valueOrThrow(Right.of(3)))
      .toBe(3);
  });

  test("throws the error of a Left", () => {
    expect(() => valueOrThrow(Left.of(new Error("boom"))))
      .toThrow("boom");
  });
});

describe("the monad laws on Either, with structural equality", () => {
  type AnyEither = Either<unknown, unknown>;

  // Right and Left holding each edge value, and nested boxes of both cases.
  const samples: AnyEither[] = [
    ...EDGE_VALUES.map((value) => Right.of<unknown, unknown>(value)),
    ...EDGE_VALUES.map((value) => Left.of<unknown, unknown>(value)),
    Right.of(Right.of(0)),
    Left.of(Right.of(0)),
  ];

  const either: MonadUnderTest<AnyEither, unknown> = {
    name: "Either",
    samples,
    values: EDGE_VALUES,
    of: (value) => Right.of(value),
    map: (box, f) => map(box, f),
    flatMap: (box, f) => flatMap(box, f),
    equal: (a, b) => isDeepStrictEqual(a, b),
    functions: [
      Right.of((value: unknown) => [value]),
      Right.of((value: unknown) => ({ wrapped: value })),
      // A Left function: ap returns the Left, whatever the value is.
      Left.of<unknown, (value: unknown) => unknown>("no function"),
    ],
    ap: (ff, fa) => ap(ff as AnyEither & Either<(value: unknown) => unknown, unknown>, fa),
    cases: ["Right", "Left"],
    successCase: "Right",
    caseOf: (box) => match(box, { Right: () => "Right", Left: () => "Left" }),
    // Non-trivial: f and g change the value, so a wrong map shows up.
    f: (value) => [value],
    g: (value) => ({ wrapped: value }),
    // The steps: a null is a Left, so both cases reach the associativity check.
    step: (value) => (value === null || value === undefined ? Left.of("missing") : Right.of([value])),
    nextStep: (value) => (value === undefined ? Left.of("undefined") : Right.of({ next: value })),
  };

  test.each(monadLaws(either))("%s", (_, check) => {
    expect(check)
      .not.toThrow();
  });

  test("every law holds on generated boxes, values and functions", () => {
    const values = fc.anything({ maxDepth: 2 });
    const boxes = fc.oneof(
      values.map((value) => Right.of<unknown, unknown>(value)),
      values.map((error) => Left.of<unknown, unknown>(error)),
    );
    fc.assert(
      fc.property(
        fc.array(boxes, { maxLength: 6 }),
        fc.array(values, { maxLength: 4 }),
        fc.func(values),
        fc.func(values),
        fc.func(boxes),
        fc.func(boxes),
        (generatedSamples, generated, f, g, step, nextStep) => {
          monadLaws({
            ...either,
            samples: [...either.samples, ...generatedSamples],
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
  });
});

describe("a throwing step", () => {
  // Either does not catch a throw: the exception propagates out of map and flatMap (#460).
  test("map lets a throw from the step propagate", () => {
    expect(() => map(Right.of(1), () => {
      throw new Error("step failed");
    }))
      .toThrow("step failed");
  });

  test("flatMap lets a throw from the step propagate", () => {
    expect(() => flatMap(Right.of(1), () => {
      throw new Error("step failed");
    }))
      .toThrow("step failed");
  });

  test("a Left never runs the step, so nothing is thrown", () => {
    expect(map(Left.of("no"), () => {
      throw new Error("never runs");
    }))
      .toEqual(Left.of("no"));
  });
});

describe("attempt", () => {
  test("returns a Right of the result when the function does not throw", () => {
    const parse = attempt((text: string) => Number(text));
    expect(valueOrThrow(parse("42")))
      .toBe(42);
  });

  test("returns a Left of the thrown Error itself", () => {
    const cause = new SyntaxError("bad");
    const parse = attempt((): number => {
      throw cause;
    });
    const result = parse();
    expect(result)
      .toEqual(Left.of(cause));
    expect(() => valueOrThrow(result))
      .toThrow(cause);
  });

  test("wraps a thrown non-Error as an Error, keeping the value as its cause", () => {
    const parse = attempt((): number => {
      throw "text";
    });
    expect(() => valueOrThrow(parse()))
      .toThrow(expect.objectContaining({ message: "text", cause: "text" }));
  });

  test("turns the thrown value into the Left's error with onError", () => {
    class Malformed {
      public constructor(public readonly input: string) {}
    }
    const decode = attempt(
      (raw: string) => decodeURIComponent(raw),
      (thrown) => new Malformed(String(thrown)),
    );
    expect(() => valueOrThrow(decode("%E0%A4%A")))
      .toThrow(Malformed);
    expect(valueOrThrow(decode("a%20b")))
      .toBe("a b");
  });

  test("passes every argument on to the function", () => {
    const add = attempt((left: number, right: number) => left + right);
    expect(valueOrThrow(add(2, 3)))
      .toBe(5);
  });
});
