import { describe, expect, test } from "vitest";
import { compileSource, type CompiledNode } from "@tinker/core/compiler";
import { valueOrThrow } from "@tinker/functional";
import { coversNumbers } from "./number-cover.ts";

type Match = Extract<CompiledNode, { kind: "match" }>;

/** The patterns of the cases of `@match n { … }`, written as their headers. */
function patternsOf(...headers: readonly string[]) {
  const cases = headers.map((header) => `@case ${header} { <p>x</p> }`)
    .join(" ");
  const [node] = valueOrThrow(compileSource(`@match n { ${cases} }`, []));
  return (node as Match).cases.map((current) => current.pattern);
}

describe("coversNumbers", () => {
  test("relations and ranges that leave no gap cover the numbers", () => {
    expect(coversNumbers(patternsOf("< 60", "60..89", "> 89")))
      .toBe(true);
    expect(coversNumbers(patternsOf("<= 0", "> 0")))
      .toBe(true);
    expect(coversNumbers(patternsOf("..0", "0..")))
      .toBe(true);
    expect(coversNumbers(patternsOf("0..", "< 0")))
      .toBe(true);
  });

  test("a number literal fills a point, through as and alternatives", () => {
    expect(coversNumbers(patternsOf("< 0", "0 as zero", "> 0")))
      .toBe(true);
    expect(coversNumbers(patternsOf("< 0 | 0", "> 0")))
      .toBe(true);
    expect(coversNumbers(patternsOf("< 0", "> 0")))
      .toBe(false);
  });

  test("a gap between two intervals, or at either end, is not covered", () => {
    expect(coversNumbers(patternsOf("< 60", "60..89", ">= 90")))
      .toBe(false);
    expect(coversNumbers(patternsOf("0..")))
      .toBe(false);
    expect(coversNumbers(patternsOf("..0")))
      .toBe(false);
    expect(coversNumbers([]))
      .toBe(false);
    expect(coversNumbers(patternsOf("< 0", "1..2", "> 2")))
      .toBe(false);
  });

  test("an interval inside what is covered changes nothing", () => {
    expect(coversNumbers(patternsOf("< 10", "1..2", ">= 10")))
      .toBe(true);
    expect(coversNumbers(patternsOf("< 10", "1..2", "> 10")))
      .toBe(false);
  });

  test("other patterns, and relations to other literals, cover no number", () => {
    expect(coversNumbers(patternsOf("< \"x\"", ">= 0")))
      .toBe(false);
    expect(coversNumbers(patternsOf("!== 3", "3")))
      .toBe(false);
    expect(coversNumbers(patternsOf("\"a\"", "number", "not 1")))
      .toBe(false);
  });
});
