// `tinker i18n-status`: how far each locale's catalog has got, against the source catalog that
// extraction last wrote. It reads the catalogs only: nothing is built.

import { type CatalogProgress, catalogProgress } from "@tinker/compiler";
import type { I18nSettings } from "./i18n.ts";

/** How many missing messages a locale's line names before it says how many more there are. */
const NAMED = 10;

/** The status of the app's locales: one line each, and whether every locale is complete. */
export interface StatusReport {
  readonly lines: string[];
  /** Whether every locale other than the source locale has every message translated. */
  readonly complete: boolean;
}

/**
 * The status of each locale other than the source locale: how many of its messages are translated,
 * and which are not.
 *
 * @param root The folder of the app.
 * @param settings The i18n settings of the app.
 * @returns The lines, in tinker.json's order, and whether every locale is complete.
 * @throws If a catalog or the source catalog is not valid XLIFF, or the source catalog is missing.
 */
export function statusReport(root: string, settings: I18nSettings): StatusReport {
  const progress = settings.locales
    .filter((entry) => entry.locale !== settings.sourceLocale)
    .map((entry) => ({ locale: entry.locale, progress: catalogProgress(root, entry.locale) }));
  return {
    lines: progress.map(({ locale, progress: done }) => describeProgress(locale, done)),
    complete: progress.every(({ progress: done }) =>
      done !== undefined && done.missing.length === 0),
  };
}

/**
 * The line of one locale's progress.
 *
 * @param locale The locale.
 * @param progress Its progress, or undefined when it has no catalog yet.
 * @returns The line.
 */
function describeProgress(locale: string, progress: CatalogProgress | undefined): string {
  if (progress === undefined) {
    return `${locale}: no catalog yet; tinker extract-i18n creates it`;
  }
  if (progress.total === 0) {
    return `${locale}: no messages in the source catalog`;
  }
  const { missing, total } = progress;
  if (missing.length === 0) {
    return `${locale}: all ${total} translated`;
  }
  const named = missing.slice(0, NAMED)
    .join(", ");
  const more = missing.length > NAMED ? `, and ${missing.length - NAMED} more` : "";
  return `${locale}: ${total - missing.length} of ${total} translated; missing ${named}${more}`;
}
