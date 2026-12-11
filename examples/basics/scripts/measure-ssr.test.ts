// @vitest-environment node
import { expect, test } from "vitest";
import { median, summarize, table, type Sample } from "./measure-ssr.ts";

/** A hydrated load whose three measurements are `value`. */
function sample(value: number): Sample {
  return { shown: value, ready: value, script: value, fellBack: false };
}

test("the median of an odd count is the middle value, in any order", () => {
  expect(median([30, 10, 20]))
    .toBe(20);
});

test("the median of an even count is the mean of the two middle values", () => {
  expect(median([40, 10, 30, 20]))
    .toBe(25);
});

test("summarize gives the median of each measurement, rounded, and counts the fallbacks", () => {
  expect(summarize([sample(10.4), { ...sample(20.6), script: 1, fellBack: true }, sample(30)]))
    .toEqual({ shown: 21, ready: 21, script: 10, fallbacks: 1 });
});

test("table prints one Markdown row per page, after a header", () => {
  expect(table([{ page: "/", summary: { shown: 1, ready: 2, script: 3, fallbacks: 0 } }]))
    .toBe([
      "| page | shown | ready | script | fallbacks |",
      "| --- | --- | --- | --- | --- |",
      "| `/` | 1 ms | 2 ms | 3 ms | 0 |",
    ].join("\n"));
});
