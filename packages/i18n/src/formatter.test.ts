import { describe, expect, test } from "vitest";
import { Injector, inject, provide, runInInjectionContext } from "@tinker/core";
import { IntlFormatter } from "./formatter.ts";
import { LOCALE_ID } from "./locale.ts";

/** An `IntlFormatter` in the locale `locale`, created as DI creates it. */
function formatterFor(locale: string): IntlFormatter {
  const { injector } = Injector.create({
    providers: [IntlFormatter, provide(LOCALE_ID, { useValue: locale })],
  });
  return runInInjectionContext(injector, () => inject(IntlFormatter));
}

describe("IntlFormatter", () => {
  test("formats numbers in the app's locale", () => {
    expect(formatterFor("en-US")
      .number(1234.5))
      .toBe("1,234.5");
    expect(formatterFor("fr-FR")
      .number(1234.5))
      .toBe(new Intl.NumberFormat("fr-FR")
        .format(1234.5));
  });

  test("passes number options to Intl", () => {
    expect(formatterFor("en-US")
      .number(1.25, { maximumFractionDigits: 1 }))
      .toBe("1.3");
  });

  test("formats dates in the app's locale, from a Date or a time in milliseconds", () => {
    const day = Date.UTC(2026, 0, 2);
    const options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeZone: "UTC" };
    expect(formatterFor("en-US")
      .date(new Date(day), options))
      .toBe("Jan 2, 2026");
    expect(formatterFor("en-US")
      .date(day, options))
      .toBe("Jan 2, 2026");
  });

  test("formats an amount in the given currency", () => {
    expect(formatterFor("en-US")
      .currency(12.5, "EUR"))
      .toBe("€12.50");
    expect(formatterFor("en-US")
      .currency(12.5, "USD"))
      .toBe("$12.50");
  });

  test("a currency's options do not change its currency", () => {
    expect(formatterFor("en-US")
      .currency(12, "EUR", { style: "decimal" }))
      .toBe("€12.00");
  });
});
