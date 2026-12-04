import { describe, expect, test } from "vitest";
import * as i18n from "./index.ts";

describe("the public API of @tinker/i18n", () => {
  test("exports the locale, the formatter, its pipes, the plural category and the providers", () => {
    expect(Object.keys(i18n)
      .sort())
      .toEqual([
        "CurrencyPipe",
        "DatePipe",
        "Formatter",
        "IntlFormatter",
        "LOCALE_ID",
        "NumberPipe",
        "i18nProviders",
        "pluralCategory",
      ]);
  });
});
