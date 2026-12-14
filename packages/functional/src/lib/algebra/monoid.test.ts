/*
 * The monoid instances, checked with the monoid laws on generated values (fixed seed, so a failure
 * reproduces), and `fold` on known lists.
 */
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { None, Some, type Maybe } from "../types/maybe.ts";
import { type LawCheck, monoidLaws, semigroupLaws } from "../../testing.ts";
import {
  allMonoid,
  anyMonoid,
  arrayMonoid,
  firstMonoid,
  fold,
  lastMonoid,
  type Monoid,
  productMonoid,
  safeIntegerProductMonoid,
  safeIntegerSumMonoid,
  stringMonoid,
  sumMonoid,
} from "./monoid.ts";

const SEED = { seed: 2026 };

/** Runs every check of a law set; a failing check throws with its description. */
const runAll = (checks: readonly LawCheck[]): void => {
  for (const [, check] of checks) {
    check();
  }
};

/** Generated maybes: a Some of an integer, or a None. */
const maybes = fc.option(fc.integer(), { nil: undefined })
  .map((value): Maybe<number> => (value === undefined ? None.of<number>() : Some.of(value)));

describe("monoid laws on the instances", () => {
  test("sum over bigints: the laws hold on generated values", () => {
    fc.assert(fc.property(fc.array(fc.bigInt(), { maxLength: 6 }), (samples) => {
      runAll(monoidLaws({ name: "sum", samples, monoid: sumMonoid }));
    }), SEED);
  });

  test("product over bigints: the laws hold on generated values", () => {
    fc.assert(fc.property(fc.array(fc.bigInt(), { maxLength: 6 }), (samples) => {
      runAll(monoidLaws({ name: "product", samples, monoid: productMonoid }));
    }), SEED);
  });

  // Each triple of samples stays within the safe range: |x| <= MAX / 3 for sums, and
  // |x| <= 2^17 for products (so three factors stay below 2^53), so every step is exact.
  test("sum over safe integers: the laws hold while the sums stay safe", () => {
    const bound = Math.floor(Number.MAX_SAFE_INTEGER / 3);
    fc.assert(fc.property(
      fc.array(fc.integer({ min: -bound, max: bound }), { maxLength: 6 }),
      (samples) => {
        runAll(monoidLaws({ name: "safe sum", samples, monoid: safeIntegerSumMonoid }));
      },
    ), SEED);
  });

  test("product over safe integers: the laws hold while the products stay safe", () => {
    const bound = 2 ** 17;
    fc.assert(fc.property(
      fc.array(fc.integer({ min: -bound, max: bound }), { maxLength: 6 }),
      (samples) => {
        runAll(monoidLaws({ name: "safe product", samples, monoid: safeIntegerProductMonoid }));
      },
    ), SEED);
  });

  test("strings: the laws hold on generated values", () => {
    fc.assert(fc.property(fc.array(fc.string(), { maxLength: 6 }), (samples) => {
      runAll(monoidLaws({ name: "string", samples, monoid: stringMonoid }));
    }), SEED);
  });

  test("arrays: the laws hold on generated values, compared by contents", () => {
    fc.assert(fc.property(
      fc.array(fc.array(fc.integer(), { maxLength: 3 }), { maxLength: 5 }),
      (samples) => {
        runAll(monoidLaws({ name: "array", samples, monoid: arrayMonoid<number>() }));
      },
    ), SEED);
  });

  test("all and any over booleans: the laws hold on every pair and triple", () => {
    const samples = [true, false];
    runAll(monoidLaws({ name: "all", samples, monoid: allMonoid }));
    runAll(monoidLaws({ name: "any", samples, monoid: anyMonoid }));
  });

  test("first and last over Maybes: the laws hold on generated values", () => {
    fc.assert(fc.property(fc.array(maybes, { maxLength: 5 }), (samples) => {
      runAll(monoidLaws({ name: "first", samples, monoid: firstMonoid<number>() }));
      runAll(monoidLaws({ name: "last", samples, monoid: lastMonoid<number>() }));
    }), SEED);
  });
});

describe("safe integer monoids past the safe range", () => {
  test("the sum is not associative once a partial sum leaves the safe range", () => {
    const samples = [Number.MAX_SAFE_INTEGER, 2, -2];
    const failing = monoidLaws({ name: "sum", samples, monoid: safeIntegerSumMonoid })
      .filter(([, check]) => {
        try {
          check();
          return false;
        } catch {
          return true;
        }
      })
      .map(([description]) => description);
    expect(failing)
      .toEqual(["sum: concat is associative: concat(concat(x, y), z) is concat(x, concat(y, z))"]);
  });

  test("the product is not associative once a partial product leaves the safe range", () => {
    const samples = [2 ** 27 + 1, 2 ** 27 + 1, 2 ** 27 + 5];
    expect(() => runAll(monoidLaws({ name: "product", samples, monoid: safeIntegerProductMonoid })))
      .toThrow("product: concat is not associative");
  });
});

describe("semigroup laws", () => {
  test("a semigroup that is not associative fails the associativity check", () => {
    const subtraction = { concat: (x: number, y: number) => x - y };
    const checks = semigroupLaws({ name: "minus", samples: [1, 2, 3], semigroup: subtraction });
    expect(() => runAll(checks))
      .toThrow("minus: concat is not associative");
  });
});

describe("monoid laws catch a wrong monoid", () => {
  test("an empty that is not the identity fails the identity checks", () => {
    const wrong: Monoid<bigint> = { concat: (x, y) => x + y, empty: 1n };
    const failing = monoidLaws({ name: "bad sum", samples: [0n, 2n], monoid: wrong })
      .filter(([, check]) => {
        try {
          check();
          return false;
        } catch {
          return true;
        }
      })
      .map(([description]) => description);
    expect(failing)
      .toEqual([
        "bad sum: empty is a left identity: concat(empty, x) is x",
        "bad sum: empty is a right identity: concat(x, empty) is x",
      ]);
  });
});

describe("fold", () => {
  test("joins the values in order, starting from empty", () => {
    expect(fold(sumMonoid, [1n, 2n, 3n]))
      .toBe(6n);
    expect(fold(safeIntegerSumMonoid, [1, 2, 3]))
      .toBe(6);
    expect(fold(safeIntegerProductMonoid, [2, 3, 4]))
      .toBe(24);
    expect(fold(productMonoid, [2n, 3n, 4n]))
      .toBe(24n);
    expect(fold(stringMonoid, ["a", "b", "c"]))
      .toBe("abc");
    expect(fold(allMonoid, [true, false]))
      .toBe(false);
    expect(fold(anyMonoid, [false, true]))
      .toBe(true);
  });

  test("an empty list folds to empty", () => {
    expect(fold(sumMonoid, []))
      .toBe(0n);
    expect(fold(safeIntegerProductMonoid, []))
      .toBe(1);
    expect(fold(allMonoid, []))
      .toBe(true);
    expect(fold(anyMonoid, []))
      .toBe(false);
    expect(fold(arrayMonoid<number>(), []))
      .toEqual([]);
  });

  test("arrays collect their items in order", () => {
    expect(fold(arrayMonoid<number>(), [[1], [], [2, 3]]))
      .toEqual([1, 2, 3]);
  });

  test("first keeps the first Some, last keeps the last Some", () => {
    const list = [None.of<number>(), Some.of(1), Some.of(2), None.of<number>()];
    expect(fold(firstMonoid<number>(), list))
      .toEqual(Some.of(1));
    expect(fold(lastMonoid<number>(), list))
      .toEqual(Some.of(2));
    expect(fold(firstMonoid<number>(), [None.of<number>()]))
      .toEqual(None.of());
  });
});
