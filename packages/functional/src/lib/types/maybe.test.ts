import { inspect } from "node:util";
import { isDeepStrictEqual } from "node:util";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  EDGE_VALUES,
  type FunctorUnderTest,
  functorLaws,
  monadLaws,
  type MonadUnderTest,
} from "../testing/laws.ts";
import {
  fromNullable,
  getOrElse,
  getOrThrow,
  orElse,
  isNone,
  isSome,
  None,
  Some,
  type Maybe,
} from "./maybe.ts";
import { ap, flatMap, map } from "../algebra/functor.ts";
import { isEqual } from "../core/equality.ts";
import { MATCHABLE, match } from "../core/match.ts";

const show = (m: Maybe<unknown>): string =>
  match(m, { Some: (value) => `some ${inspect(value)}`, None: () => "none" });

describe("Some and None", () => {
  test("of builds each case, and match reads it", () => {
    expect(show(Some.of(1)))
      .toBe("some 1");
    expect(show(None.of()))
      .toBe("none");
  });

  test("every None.of returns the same instance, and they are equal", () => {
    expect(None.of<number>())
      .toBe(None.of<string>());
    expect(isEqual(None.of(), None.of<number>()))
      .toBe(true);
  });
});

describe("map and flatMap, data-first and data-last", () => {
  test("map transforms a Some and keeps a None", () => {
    expect(show(map(Some.of(2), (n: number) => n * 10)))
      .toBe("some 20");
    expect(show(map(None.of<number>(), (n: number) => n * 10)))
      .toBe("none");
    expect(show(map((n: number) => n + 1)(Some.of(1))))
      .toBe("some 2");
  });

  test("flatMap chains a step that may produce nothing", () => {
    const positive = (n: number): Maybe<number> => (n > 0 ? Some.of(n) : None.of<number>());
    expect(show(flatMap(Some.of(1), positive)))
      .toBe("some 1");
    expect(show(flatMap(Some.of(-1), positive)))
      .toBe("none");
    expect(show(flatMap(None.of<number>(), positive)))
      .toBe("none");
    expect(show(flatMap(positive)(Some.of(-1))))
      .toBe("none");
  });
});

describe("isSome and isNone", () => {
  test("isSome and isNone tell the cases apart", () => {
    expect(isSome(Some.of(1)))
      .toBe(true);
    expect(isSome(None.of()))
      .toBe(false);
    expect(isNone(None.of()))
      .toBe(true);
    expect(isNone(Some.of(1)))
      .toBe(false);
  });

  test("isSome and isNone narrow the type, so the case's own members are typed", () => {
    const maybe: Maybe<number> = Math.random() < 2 ? Some.of(1) : None.of();
    if (isSome(maybe)) {
      const some: Some<number> = maybe;
      expect(some[MATCHABLE].args)
        .toEqual([1]);
    } else {
      const none: None = maybe;
      expect(none[MATCHABLE].args)
        .toEqual([]);
    }
    const other: Maybe<number> = Some.of(2);
    if (isNone(other)) {
      throw new Error("a Some is not a None");
    }
    const some: Some<number> = other;
    expect(some[MATCHABLE].args)
      .toEqual([2]);
  });

  test("the shared None and its args are frozen, so no caller can change them", () => {
    const shared = None.of<number>();
    expect(Object.isFrozen(shared))
      .toBe(true);
    expect(Object.isFrozen(shared[MATCHABLE]))
      .toBe(true);
    expect(Object.isFrozen(shared[MATCHABLE].args))
      .toBe(true);
    expect(() => Reflect.apply(Array.prototype.push, shared[MATCHABLE].args, [1]))
      .toThrow(TypeError);
    expect(None.of())
      .toBe(shared);
  });
});

describe("Maybe on every edge value", () => {
  const cases = EDGE_VALUES.map((value) => [inspect(value), value] as const);

  test.each(cases)("a Some of %s is a Some, and map with the identity keeps it", (_, value) => {
    expect(isSome(Some.of(value)))
      .toBe(true);
    const kept = valueOf(map(Some.of(value), (x: unknown) => x));
    expect(Object.is(kept, value))
      .toBe(true);
  });

  test.each(cases)("flatMap with of keeps a Some of %s", (_, value) => {
    const chained = valueOf(flatMap(Some.of(value), Some.of));
    expect(Object.is(chained, value))
      .toBe(true);
  });

  test.each(cases)("map composes on a Some of %s", (_, value) => {
    const f = (x: unknown) => [x];
    const g = (x: unknown) => ({ wrapped: x });
    const once = valueOf(map(map(Some.of(value), f), g));
    const fused = valueOf(map(Some.of(value), (x: unknown) => g(f(x))));
    expect(isDeepStrictEqual(once, fused))
      .toBe(true);
  });

  test.each(cases)("a flatMap to None on a Some of %s gives None", (_, value) => {
    expect(isNone(flatMap(Some.of(value), () => None.of())))
      .toBe(true);
  });

  test.each(cases)("match picks the Some case of a Some of %s", (_, value) => {
    expect(match(Some.of(value), { Some: () => "Some", None: () => "None" }))
      .toBe("Some");
  });

  test.each(cases)("a Some of a Some of %s equals another, and not a None", (_, value) => {
    expect(isEqual(Some.of(Some.of(value)), Some.of(Some.of(value))))
      .toBe(true);
    expect(isEqual(Some.of(Some.of(value)), None.of()))
      .toBe(false);
  });
});

/** A marker for "no value", since every edge value is a value. */
const NOT_A_VALUE: unknown = Symbol("not a value");

/** The value of a Some, or the marker for a None. */
const valueOf = (m: Maybe<unknown>): unknown =>
  match(m, { Some: (x) => x, None: () => NOT_A_VALUE });

describe("fromNullable and getOrThrow", () => {
  test("fromNullable is a None for null and undefined, and a Some for any other value", () => {
    expect(isNone(fromNullable(null)))
      .toBe(true);
    expect(isNone(fromNullable(undefined)))
      .toBe(true);
    expect(isSome(fromNullable(0)))
      .toBe(true);
    expect(isSome(fromNullable("")))
      .toBe(true);
  });

  test("getOrThrow gives the value of a Some, and throws the error it is given for a None", () => {
    expect(getOrThrow(Some.of(3), () => new Error("unused")))
      .toBe(3);
    expect(() => getOrThrow(None.of(), () => new Error("missing")))
      .toThrow("missing");
  });
});

describe("getOrElse and orElse", () => {
  test("getOrElse gives the value of a Some, or the fallback for a None", () => {
    expect(getOrElse(Some.of(1), 2))
      .toBe(1);
    expect(getOrElse(None.of<number>(), 2))
      .toBe(2);
  });

  test("orElse keeps a Some, or gives what the other maybe is", () => {
    expect(isSome(orElse(Some.of(1), () => None.of())))
      .toBe(true);
    expect(orElse(None.of<number>(), () => Some.of(2)))
      .toEqual(Some.of(2));
  });
});

// The law checks run with functions that change the value's shape: `x => [x]` and
// `x => ({ wrapped: x })`. Identity functions would make the composition law trivially true.
// Maybe compares under EQUALS, which compares values with `isEqual`: a fresh array or object is
// never `isEqual` to another, so the checks compare the values with `isDeepStrictEqual`.

describe("monadLaws on the library's Maybe", () => {
  const maybe: MonadUnderTest<Maybe<unknown>, unknown> = {
    name: "Maybe",
    samples: [...EDGE_VALUES.map((value) => Some.of(value)), Some.of(Some.of(0)), None.of()],
    values: EDGE_VALUES,
    of: (value) => Some.of(value),
    map: (self, f) => map(self, f),
    flatMap: (self, f) => flatMap(self, f),
    equal: (a, b) => isDeepStrictEqual(a, b),
    functions: [
      Some.of((value: unknown) => [value]),
      Some.of((value: unknown) => ({ wrapped: value })),
      // A None function: ap returns None, whatever the value is.
      None.of<(value: unknown) => unknown>(),
    ],
    ap: (ff, fa) => ap(ff as Maybe<(value: unknown) => unknown>, fa),
    cases: ["Some", "None"],
    successCase: "Some",
    caseOf: (self) => match(self, { Some: () => "Some", None: () => "None" }),
    f: (value) => [value],
    g: (value) => ({ wrapped: value }),
    step: (value) => Some.of(value),
    nextStep: (value) => (value === null || value === undefined ? None.of() : Some.of([value])),
  };

  test("every law holds on every edge value, nested boxes included", () => {
    for (const [description, check] of monadLaws(maybe)) {
      expect(check, description)
        .not.toThrow();
    }
  });

  test("every law holds on generated boxes, values and functions", () => {
    const boxes = fc.oneof(
      fc.constant(None.of<unknown>()),
      fc.anything({ maxDepth: 2 })
        .map((value) => Some.of<unknown>(value)),
    );
    const values = fc.anything({ maxDepth: 2 });
    fc.assert(
      fc.property(
        fc.array(boxes, { maxLength: 6 }),
        fc.array(values, { maxLength: 4 }),
        fc.func(values),
        fc.func(values),
        fc.func(boxes),
        fc.func(boxes),
        (samples, generated, f, g, step, nextStep) => {
          monadLaws({
            ...maybe,
            samples: [...maybe.samples, ...samples],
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

describe("functorLaws on the library's Maybe, which has no flatMap of its own here", () => {
  const maybeFunctor: FunctorUnderTest<Maybe<unknown>, unknown> = {
    name: "Maybe",
    samples: [...EDGE_VALUES.map((value) => Some.of(value)), None.of()],
    map: (self, f) => map(self, f),
    equal: (a, b) => isDeepStrictEqual(a, b),
    f: (value) => [value],
    g: (value) => ({ wrapped: value }),
  };

  test("every functor law holds on every edge value", () => {
    for (const [description, check] of functorLaws(maybeFunctor)) {
      expect(check, description)
        .not.toThrow();
    }
  });

  test("a map that applies its function twice fails the composition law", () => {
    const broken: FunctorUnderTest<Maybe<unknown>, unknown> = {
      ...maybeFunctor,
      map: (self, f) => map(self, (value) => f(f(value))),
    };
    expect(functorLaws(broken)[1]![1])
      .toThrow("map does not compose");
  });
});

describe("a throwing step on a Maybe", () => {
  // Maybe does not catch a throw either: the exception propagates out of map and flatMap (#460).
  test("map lets a throw from the step propagate", () => {
    expect(() => map(Some.of(1), () => {
      throw new Error("step failed");
    }))
      .toThrow("step failed");
  });

  test("flatMap lets a throw from the step propagate", () => {
    expect(() => flatMap(Some.of(1), () => {
      throw new Error("step failed");
    }))
      .toThrow("step failed");
  });
});
