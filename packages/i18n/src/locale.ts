// The locale of the app. A build made for one locale sets `__TINKER_LOCALE__` (the CLI's
// `tinker build` does, through Vite's `define`); without it, the browser's language is used.

import { InjectionToken } from "@tinker/core";

/** The locale of the app, such as `"fr"`: the formatters use it. Provided by `i18nProviders`. */
export const LOCALE_ID = new InjectionToken<string>("LOCALE_ID");

// Set by the build, as a string literal. Read with `typeof`, so an unset constant is not an error.
declare const __TINKER_LOCALE__: unknown;

/**
 * The locale the build was made for, when the build set one.
 *
 * @returns The locale, or undefined when the build set none.
 */
export function buildLocale(): string | undefined {
  return typeof __TINKER_LOCALE__ === "string" ? __TINKER_LOCALE__ : undefined;
}

/**
 * The browser's language, such as `"fr-FR"`, or `"en"` where there is no browser to ask.
 *
 * @returns The language of the browser.
 */
export function browserLocale(): string {
  return globalThis.navigator?.language ?? "en";
}
