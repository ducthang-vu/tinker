// The pipes: template functions a template calls as `value | number`, `value | date(...)` and
// `value | currency("EUR")`. A component lists them in `imports`, as it lists any template
// function. They format through `Formatter`, so an app that replaces the formatter changes them
// too.

import { inject, TemplateFunction, type TemplateFunctionContract } from "@tinker/core";
import { Formatter } from "./formatter.ts";

@TemplateFunction("number")
/** `value | number`, or `value | number({ maximumFractionDigits: 1 })`: a number in the locale. */
export class NumberPipe
implements TemplateFunctionContract<[number, Intl.NumberFormatOptions?], string> {
  private readonly formatter = inject(Formatter);

  /**
   * Formats the number through the formatter.
   *
   * @param value The number.
   * @param options The `Intl` options, if the template gives any.
   * @returns The text to show.
   */
  call(value: number, options?: Intl.NumberFormatOptions): string {
    return this.formatter.number(value, options);
  }
}

@TemplateFunction("date")
/** `value | date` or `value | date({ dateStyle: "medium" })`: a date in the app's locale. */
export class DatePipe
implements TemplateFunctionContract<[Date | number, Intl.DateTimeFormatOptions?], string> {
  private readonly formatter = inject(Formatter);

  /**
   * Formats the date through the formatter.
   *
   * @param value The date, or a time in milliseconds.
   * @param options The `Intl` options, if the template gives any.
   * @returns The text to show.
   */
  call(value: Date | number, options?: Intl.DateTimeFormatOptions): string {
    return this.formatter.date(value, options);
  }
}

@TemplateFunction("currency")
/** `value | currency("EUR")`: an amount of money in the given currency, in the app's locale. */
export class CurrencyPipe
implements TemplateFunctionContract<[number, string, Intl.NumberFormatOptions?], string> {
  private readonly formatter = inject(Formatter);

  /**
   * Formats the amount through the formatter.
   *
   * @param value The amount.
   * @param code The ISO 4217 currency code.
   * @param options The `Intl` number options, if the template gives any.
   * @returns The text to show.
   */
  call(value: number, code: string, options?: Intl.NumberFormatOptions): string {
    return this.formatter.currency(value, code, options);
  }
}
