/*
 * Compile-time checks for native Maps and records. Each `@ts-expect-error` line must fail to
 * compile: the typecheck script fails when one of them compiles, since an unused directive is an
 * error. A Map keeps its key type, and a record keeps its keys, while the values change to the
 * type the function returns.
 */
import { describe, expect, test } from "vitest";
import { map } from "./functor.ts";

describe("map on native types, checked at compile time", () => {
  test("a Map keeps its keys and maps its values", () => {
    const counts = new Map<string, number>([["a", 1]]);
    const labels: Map<string, string> = map(counts, (n) => `${n}`);
    expect(labels.get("a"))
      .toBe("1");

    // @ts-expect-error the keys are still strings; a Map of number keys does not follow.
    const wrongKeys: Map<number, string> = map(counts, (n) => `${n}`);
    // @ts-expect-error the values are strings now; a Map of numbers does not follow.
    const wrongValues: Map<string, number> = map(counts, (n) => `${n}`);
    expect([wrongKeys, wrongValues])
      .toHaveLength(2);
  });

  test("a data-last map keeps the Map's keys", () => {
    const toText = map((n: number) => `${n}`);
    const labels: Map<string, string> = toText(new Map<string, number>([["a", 1]]));
    expect(labels.size)
      .toBe(1);
  });

  test("a record keeps its keys and maps its values", () => {
    const counts = { a: 1, b: 2 };
    const labels: { a: string; b: string } = map(counts, (n) => `${n}`);
    expect(labels.a)
      .toBe("1");

    // @ts-expect-error the values are strings now; a record of numbers does not follow.
    const wrongValues: { a: number; b: number } = map(counts, (n) => `${n}`);
    // @ts-expect-error a record keeps its keys: an extra key is not in the mapped record.
    const extraKey: { a: string; b: string; c: string } = map(counts, (n) => `${n}`);
    expect([wrongValues, extraKey])
      .toHaveLength(2);
  });

  test("a data-last map keeps the record's keys", () => {
    const toText = map((n: number) => `${n}`);
    const labels: { a: string } = toText({ a: 1 });
    expect(labels.a)
      .toBe("1");
  });

  test("a class instance with the same fields is not a record", () => {
    class Pair {
      a = 1;
      b = 2;
    }
    const toText = map((n: number) => `${n}`);
    // @ts-expect-error a class instance has no index signature, so it is not a record.
    const mapping = () => map(new Pair(), (n) => `${n}`);
    // @ts-expect-error the data-last form rejects a class instance too.
    const labelling = () => toText(new Pair());
    expect(mapping)
      .toThrow("map needs a functor");
    expect(labelling)
      .toThrow("map needs a functor");
  });
});
