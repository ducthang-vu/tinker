/*
 * The functor laws on native Maps and plain objects (records). `map` maps the values and keeps the
 * keys: a Map returns a new Map with the same keys in the same order, and a record returns a new
 * object with the same own enumerable string keys and the same prototype. Neither has `ap` or
 * `flatMap`, so these are functor laws only.
 *
 * Generated values are compared with `isDeepStrictEqual`, which checks prototypes as well, so a
 * record that changed its prototype fails the identity law.
 */
import fc from "fast-check";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import { functorLaws, type LawCheck } from "../testing/laws.ts";
import { type Matchable } from "../core/match.ts";
import { MAP, map } from "./functor.ts";

const SEED = { seed: 2026 };

/** Runs every check of a law set; a failing check throws with its description. */
const runAll = (checks: readonly LawCheck[]): void => {
  for (const [, check] of checks) {
    check();
  }
};

/** Functions the laws apply, with plain results so each law compares values. */
const wrap = (value: unknown): unknown => ({ wrapped: value });
const twice = (value: unknown): unknown => [value, value];
const identity = (value: unknown): unknown => value;

/** A Map from generated entries; a later duplicate key replaces the earlier one. */
const mapArb = fc.array(fc.tuple(fc.string(), fc.integer()))
  .map(
    (entries) => new Map<string, number>(entries),
  );

/** A record with Object.prototype, from generated own keys. */
const recordArb = fc.dictionary(fc.string(), fc.integer());

/** A record with no prototype, built from the same keys. */
const nullRecordArb = recordArb.map((record) => {
  const result: Record<string, number> = Object.create(null) as Record<string, number>;
  for (const key of Object.keys(record)) {
    Object.defineProperty(result, key, { value: record[key], enumerable: true });
  }
  return result;
});

const doubled = (n: unknown): unknown => (typeof n === "number" ? n * 2 : n);
const shifted = (n: unknown): unknown => (typeof n === "number" ? n + 1 : n);

describe("functor laws on a Map", () => {
  test("identity, composition: every generated Map obeys the laws", () => {
    fc.assert(
      fc.property(mapArb, (box) => {
        const result = map(box, identity) as Map<string, number>;
        expect(result).not.toBe(box);
        expect(isDeepStrictEqual(result, box))
          .toBe(true);
        const composed = map(map(box, doubled) as Map<string, number>, shifted);
        expect(isDeepStrictEqual(composed, map(box, (n) => shifted(doubled(n)))))
          .toBe(true);
      }),
      SEED,
    );
  });

  test("keys stay the same and in the same order, and only the values change", () => {
    fc.assert(
      fc.property(mapArb, (box) => {
        const result = map(box, doubled) as Map<string, number>;
        expect([...result.keys()])
          .toEqual([...box.keys()]);
        for (const [key, value] of box) {
          expect(result.get(key))
            .toBe(doubled(value));
        }
      }),
      SEED,
    );
  });

  test("the library's functor checks pass on fixed samples", () => {
    runAll(functorLaws({
      name: "Map",
      samples: [new Map(), new Map([["a", 1]]), new Map([["a", 1], ["b", 2]])],
      map: (box, f) => map(box, f) as Map<string, number>,
      equal: (a, b) => isDeepStrictEqual(a, b),
      f: doubled as (value: number) => number,
      g: shifted as (value: number) => number,
    }));
  });

  test("a Map subclass is not a native Map, so it is not mapped", () => {
    class Sub extends Map<string, number> {}
    expect(() => map(new Sub([["a", 1]]), doubled))
      .toThrow("map needs a functor");
  });
});

describe("functor laws on a plain object (record)", () => {
  test("identity, composition: every generated record obeys the laws", () => {
    fc.assert(
      fc.property(fc.oneof(recordArb, nullRecordArb), (box) => {
        const result = map(box, identity) as Record<string, number>;
        expect(result).not.toBe(box);
        expect(isDeepStrictEqual(result, box))
          .toBe(true);
        const composed = map(map(box, doubled) as Record<string, number>, shifted);
        expect(isDeepStrictEqual(composed, map(box, (n) => shifted(doubled(n)))))
          .toBe(true);
      }),
      SEED,
    );
  });

  test("keys stay the same and in the same order, and the prototype is kept", () => {
    fc.assert(
      fc.property(fc.oneof(recordArb, nullRecordArb), (box) => {
        const result = map(box, doubled) as Record<string, number>;
        expect(Object.keys(result))
          .toEqual(Object.keys(box));
        expect(Object.getPrototypeOf(result))
          .toBe(Object.getPrototypeOf(box));
        for (const key of Object.keys(box)) {
          expect(result[key])
            .toBe(doubled(box[key]));
        }
      }),
      SEED,
    );
  });

  test("the library's functor checks pass on fixed samples", () => {
    runAll(functorLaws({
      name: "record",
      samples: [{}, { a: 1 }, { a: 1, b: 2 }, Object.create(null) as Record<string, number>],
      map: (box, f) => map(box, f) as Record<string, number>,
      equal: (a, b) => isDeepStrictEqual(a, b),
      f: doubled as (value: number) => number,
      g: shifted as (value: number) => number,
    }));
  });

  test("a key named __proto__ is an own key of the result, mapped like the others", () => {
    const box: Record<string, number> = {};
    Object.defineProperty(box, "__proto__", { value: 1, enumerable: true });
    const result = map(box, doubled) as Record<string, number>;
    expect(Object.keys(result))
      .toEqual(["__proto__"]);
    expect(Object.getOwnPropertyDescriptor(result, "__proto__")?.value)
      .toBe(2);
  });

  test("a class instance is not a record, so it is not mapped", () => {
    class Point {
      x = 1;
    }
    expect(() => map(new Point() as unknown as Matchable, doubled))
      .toThrow("map needs a functor");
  });

  test("an array is still mapped as an array, not as a record", () => {
    expect(map([1, 2], doubled))
      .toEqual([2, 4]);
  });
});

describe("MAP wins over the native cases", () => {
  test("a Map or a record with its own MAP method maps through that method", () => {
    const custom = new Map<string, number>([["a", 1]]);
    Object.defineProperty(custom, MAP, { value: () => "mapped by MAP" });
    expect(map(custom, doubled))
      .toBe("mapped by MAP");

    const record = { a: 1, [MAP]: (f: (value: unknown) => unknown) => f("custom") };
    expect(map(record, wrap))
      .toEqual({ wrapped: "custom" });
  });

  test("the data-last form maps Maps and records too", () => {
    const up = map((n: number) => `${n}`);
    expect(up(new Map([["a", 1]])))
      .toEqual(new Map([["a", "1"]]));
    expect(up({ a: 1 }))
      .toEqual({ a: "1" });
    expect(map({ a: 1 }, twice))
      .toEqual({ a: [1, 1] });
  });

  test("a value that is neither a functor nor a native case still throws", () => {
    expect(() => map(42 as unknown as Matchable, doubled))
      .toThrow("map needs a functor");
    expect(() => map(null as unknown as Matchable, doubled))
      .toThrow("map needs a functor");
  });
});
