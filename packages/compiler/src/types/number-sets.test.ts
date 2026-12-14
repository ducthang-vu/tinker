import { describe, expect, test } from "vitest";
import { compileSource, type CompiledNode } from "@tinker/core/compiler";
import { valueOrThrow } from "@tinker/functional";
import { intervalOf } from "./number-sets.ts";

type Match = Extract<CompiledNode, { kind: "match" }>;

/** The interval of the pattern of `@case header`. */
function intervalOfCase(header: string): string | undefined {
  const [node] = valueOrThrow(compileSource(`@match n { @case ${header} { <p>x</p> } }`, []));
  return intervalOf((node as Match).cases[0]!.pattern);
}

describe("intervalOf", () => {
  test("a number literal is a point", () => {
    expect(intervalOfCase("5"))
      .toBe("[5, 5]");
    expect(intervalOfCase("0.25"))
      .toBe("[0.25, 0.25]");
  });

  test("a range holds its ends, and an open end reaches infinity", () => {
    expect(intervalOfCase("-2.5..3"))
      .toBe("[-2.5, 3]");
    expect(intervalOfCase("18.."))
      .toBe("[18, inf)");
    expect(intervalOfCase("..100"))
      .toBe("(-inf, 100]");
  });

  test("a relation to a number is a half-line", () => {
    expect(intervalOfCase("< 60"))
      .toBe("(-inf, 60)");
    expect(intervalOfCase("<= 60"))
      .toBe("(-inf, 60]");
    expect(intervalOfCase("> 60"))
      .toBe("(60, inf)");
    expect(intervalOfCase(">= 60"))
      .toBe("[60, inf)");
  });

  test("!==, a relation to another literal, an end with an exponent and other patterns are none", () => {
    expect(intervalOfCase("!== 3"))
      .toBeUndefined();
    expect(intervalOfCase("< \"x\""))
      .toBeUndefined();
    expect(intervalOfCase("\"a\""))
      .toBeUndefined();
    expect(intervalOfCase("1..1000000000000000000000"))
      .toBeUndefined();
    expect(intervalOfCase("number"))
      .toBeUndefined();
  });
});
