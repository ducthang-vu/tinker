import { describe, expect, test } from "vitest";
import { match } from "@tinker/functional";
import { asError, callOrFail } from "./call.ts";

describe("calling a loader or mutator", () => {
  test("a call that returns gives its value as a Right", () => {
    const value = match(callOrFail(() => 7), {
      Right: (number) => number,
      Left: () => -1,
    });
    expect(value)
      .toBe(7);
  });

  test("a call that throws gives its error as a Left, the same Error it threw", () => {
    const thrown = new Error("boom");
    const error = match(callOrFail((): number => {
      throw thrown;
    }), {
      Right: () => undefined,
      Left: (failure) => failure,
    });
    expect(error)
      .toBe(thrown);
  });

  test("a call that throws something else gives it as an Error", () => {
    const error = match(callOrFail((): number => {
      throw "text";
    }), {
      Right: () => undefined,
      Left: (failure) => failure,
    });
    expect(error)
      .toEqual(new Error("text"));
  });
});

describe("the error of a failure", () => {
  test("an Error is kept as it is", () => {
    const error = new Error("kept");
    expect(asError(error))
      .toBe(error);
  });

  test("anything else is wrapped in an Error with its string form", () => {
    expect(asError("text").message)
      .toBe("text");
  });
});
