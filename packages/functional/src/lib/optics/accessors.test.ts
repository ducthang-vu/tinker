import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import { lensLaws, type LawCheck, optionalLaws, EDGE_VALUES } from "../testing/laws.ts";
import { None, Some } from "../types/maybe.ts";
import { isEqual } from "../core/equality.ts";
import { at, entry, prop } from "./accessors.ts";

/** Runs every check of a law checker, and expects none to throw. */
const expectLawful = (checks: readonly LawCheck[]): void => {
  for (const [description, check] of checks) {
    expect(check, description)
      .not.toThrow();
  }
};

/** Lists of every edge value, with and without the positions the tests read. */
const lists: readonly (readonly unknown[])[] = [
  [],
  [0],

  [, 1],
  EDGE_VALUES,
  EDGE_VALUES.slice()
    .reverse(),
];

describe("prop", () => {
  interface Point {
    readonly x: unknown;
    readonly y: number;
  }
  const x = prop<Point>()("x");

  test("reads and writes one key, and copies the record", () => {
    const point: Point = { x: 1, y: 2 };
    expect(x.get(point))
      .toBe(1);
    expect(x.set(3, point))
      .toEqual({ x: 3, y: 2 });
    expect(point)
      .toEqual({ x: 1, y: 2 });
  });

  test("returns the same record when the key already holds the part", () => {
    const point: Point = { x: NaN, y: 2 };
    expect(x.set(NaN, point))
      .toBe(point);
  });

  test("tells 0 from -0, as Object.is does", () => {
    const point: Point = { x: 0, y: 2 };
    expect(Object.is(x.set(-0, point).x, -0))
      .toBe(true);
  });

  test("obeys the lens laws on every edge value", () => {
    expectLawful(lensLaws({
      name: "prop(x)",
      optic: x,
      samples: EDGE_VALUES.map((value) => ({ x: value, y: 0 })),
      values: EDGE_VALUES,
      equal: isDeepStrictEqual,
    }));
  });
});

describe("at", () => {
  test("reads the item at the index, or nothing when there is none", () => {
    expect(isEqual(at<string>(1)
      .preview(["a", "b"]), Some.of("b")))
      .toBe(true);
    expect(isEqual(at<string>(2)
      .preview(["a", "b"]), None.of()))
      .toBe(true);
  });

  test.each([-1, 0.5, NaN, Infinity])("an index of %s holds nothing", (index) => {
    const list = ["a", "b"];
    expect(isEqual(at<string>(index)
      .preview(list), None.of()))
      .toBe(true);
    expect(at<string>(index)
      .set("c", list))
      .toBe(list);
  });

  test("a hole holds nothing, and set does not fill it", () => {
    const list: readonly (number | undefined)[] = [, 1];
    expect(isEqual(at<number | undefined>(0)
      .preview(list), None.of()))
      .toBe(true);
    expect(at<number | undefined>(0)
      .set(undefined, list))
      .toBe(list);
  });

  test("set copies the list, and keeps its holes", () => {
    const list: readonly (number | undefined)[] = [, 1, 2];
    const next = at<number | undefined>(2)
      .set(3, list);
    expect(next)
      .toEqual([, 1, 3]);
    expect(0 in next)
      .toBe(false);
    expect(list[2])
      .toBe(2);
  });

  test("set returns the same list when the item is unchanged, or missing", () => {
    const list = ["a", "b"];
    expect(at<string>(0)
      .set("a", list))
      .toBe(list);
    expect(at<string>(5)
      .set("z", list))
      .toBe(list);
  });

  test.each([0, 1, 3])("at(%s) obeys the optional laws on every edge value", (index) => {
    expectLawful(optionalLaws({
      name: `at(${index})`,
      optic: at<unknown>(index),
      samples: lists,
      values: EDGE_VALUES,
      equal: isDeepStrictEqual,
    }));
  });
});

describe("entry", () => {
  const second = entry<number, { readonly qty: unknown }>(2);
  const map = (
    ...entries: [number, { readonly qty: unknown }][]
  ): Map<number, { readonly qty: unknown }> => new Map(entries);

  test("reads the value under the key", () => {
    const byId = map([1, { qty: "a" }], [2, { qty: "b" }]);
    expect(isEqual(second.preview(byId), Some.of({ qty: "b" })))
      .toBe(true);
    expect(isEqual(entry<number, unknown>(3)
      .preview(byId), None.of()))
      .toBe(true);
  });

  test("set on a missing key returns the same Map", () => {
    const byId = map([1, { qty: "a" }]);
    expect(second.set({ qty: "z" }, byId))
      .toBe(byId);
  });

  test("set replaces the value, copies the Map, and keeps the order of the keys", () => {
    const byId = map([2, { qty: "a" }], [1, { qty: "b" }]);
    const next = second.set({ qty: "z" }, byId);
    expect(next)
      .not.toBe(byId);
    expect([...next.keys()])
      .toEqual([2, 1]);
    expect(next.get(2))
      .toEqual({ qty: "z" });
    expect(byId.get(2))
      .toEqual({ qty: "a" });
  });

  test("finds NaN, as a Map does", () => {
    const byNaN = new Map<number, string>([[NaN, "a"]]);
    expect(entry<number, string>(NaN)
      .preview(byNaN))
      .toEqual(Some.of("a"));
  });

  test("obeys the optional laws on every edge value, for keys that are kept", () => {
    const samples = [
      new Map<number, unknown>(),
      new Map<number, unknown>([[1, 0]]),
      new Map<number, unknown>(EDGE_VALUES.map((qty, index) => [index, qty])),
      new Map<number, unknown>([[2, "first"], [1, "second"]]),
    ];
    expectLawful(optionalLaws({
      name: "entry(2)",
      optic: entry<number, unknown>(2),
      samples,
      values: EDGE_VALUES,
      equal: isDeepStrictEqual,
    }));
  });
});
