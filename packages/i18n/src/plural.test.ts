import { describe, expect, test } from "vitest";
import { pluralCategory } from "./plural.ts";

describe("pluralCategory", () => {
  test("gives the English categories: one for 1, other for the rest", () => {
    expect(pluralCategory(1, "en"))
      .toBe("one");
    expect(pluralCategory(2, "en"))
      .toBe("other");
    expect(pluralCategory(0, "en"))
      .toBe("other");
  });

  test("follows the locale's own rules, where they differ from English", () => {
    expect(pluralCategory(2, "ru"))
      .toBe("few");
    expect(pluralCategory(5, "ru"))
      .toBe("many");
    expect(pluralCategory(0, "ar"))
      .toBe("zero");
  });
});
