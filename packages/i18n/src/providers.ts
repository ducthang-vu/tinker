// The providers of the i18n package: the app's locale, and the formatter the pipes use.

import { provide, type Provider } from "@tinker/core";
import { Formatter, IntlFormatter } from "./formatter.ts";
import { browserLocale, buildLocale, LOCALE_ID } from "./locale.ts";

/** What `i18nProviders` takes: the formatter to use instead of the `Intl` default. */
export interface I18nOptions {
  /** A subclass of `Formatter`, such as one that formats prices in a house style. */
  readonly formatter?: new () => Formatter;
}

/**
 * The providers of the i18n package. Spread them into the app's providers, so the pipes and the
 * locale are available: `bootstrap(App, { providers: [...i18nProviders()] })`.
 *
 * @param options The formatter to use, when it is not the `Intl` default.
 * @returns The providers: the locale (the build's, or the browser's), and the formatter.
 */
export function i18nProviders(options: I18nOptions = {}): readonly Provider[] {
  return [
    provide(LOCALE_ID, { useFactory: () => buildLocale() ?? browserLocale() }),
    provide(Formatter, { useClass: options.formatter ?? IntlFormatter }),
  ];
}
