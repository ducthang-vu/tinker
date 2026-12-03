// The formatter: the numbers, dates and currency amounts a template shows. The default uses `Intl`
// in the app's locale. An app replaces it through `i18nProviders({ formatter })`.

import { Injectable, inject } from "@tinker/core";
import { LOCALE_ID } from "./locale.ts";

/**
 * Formats values for display. A template reaches it through the `number`, `date` and `currency`
 * pipes. Subclass it, and pass the subclass to `i18nProviders` to change how values are shown.
 */
export abstract class Formatter {
  /**
   * Formats a number.
   *
   * @param value The number.
   * @param options The `Intl` options, such as `{ maximumFractionDigits: 1 }`.
   * @returns The text to show.
   */
  abstract number(value: number, options?: Intl.NumberFormatOptions): string;

  /**
   * Formats a date.
   *
   * @param value The date, or a time in milliseconds.
   * @param options The `Intl` options, such as `{ dateStyle: "medium" }`.
   * @returns The text to show.
   */
  abstract date(value: Date | number, options?: Intl.DateTimeFormatOptions): string;

  /**
   * Formats an amount of money.
   *
   * @param value The amount.
   * @param code The ISO 4217 currency code, such as `"EUR"`.
   * @param options The `Intl` number options, such as `{ maximumFractionDigits: 0 }`.
   * @returns The text to show.
   */
  abstract currency(value: number, code: string, options?: Intl.NumberFormatOptions): string;
}

@Injectable()
/** The default formatter: `Intl`, in the app's locale. */
export class IntlFormatter extends Formatter {
  private readonly locale = inject(LOCALE_ID);

  /**
   * Formats a number with `Intl.NumberFormat`.
   *
   * @param value The number.
   * @param options The `Intl` options.
   * @returns The text to show.
   */
  number(value: number, options?: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(this.locale, options)
      .format(value);
  }

  /**
   * Formats a date with `Intl.DateTimeFormat`.
   *
   * @param value The date, or a time in milliseconds.
   * @param options The `Intl` options.
   * @returns The text to show.
   */
  date(value: Date | number, options?: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.locale, options)
      .format(value);
  }

  /**
   * Formats an amount of money with `Intl.NumberFormat` in the given currency.
   *
   * @param value The amount.
   * @param code The ISO 4217 currency code.
   * @param options The `Intl` number options.
   * @returns The text to show.
   */
  currency(value: number, code: string, options?: Intl.NumberFormatOptions): string {
    const format = new Intl.NumberFormat(this.locale, { ...options, style: "currency", currency: code });
    return format.format(value);
  }
}
