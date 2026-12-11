// @vitest-environment node
import { expect, test } from "vitest";
import { median, summarize, table, type Sample } from "./measure-ssr.ts";

/** A sample whose four measurements are `value`. */
function sample(value: number): Sample {
  return { shown: value, swapped: value, hidden: value, script: value };
}

test("the median of an odd count is the middle value, in any order", () => {
  expect(median([30, 10, 20]))
    .toBe(20);
});

test("the median of an even count is the mean of the two middle values", () => {
  expect(median([40, 10, 30, 20]))
    .toBe(25);
});

test("summarize gives the median of each measurement, rounded to the millisecond", () => {
  expect(summarize([sample(10.4), { ...sample(20.6), script: 1 }, sample(30)]))
    .toEqual({ shown: 21, swapped: 21, hidden: 21, script: 10 });
});

test("table prints one Markdown row per page, after a header", () => {
  expect(table([{ page: "/", sample: { shown: 1, swapped: 2, hidden: 3, script: 4 } }]))
    .toBe([
      "| page | shown | swapped | hidden | script |",
      "| --- | --- | --- | --- | --- |",
      "| `/` | 1 ms | 2 ms | 3 ms | 4 ms |",
    ].join("\n"));
});
