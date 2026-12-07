// `tinker i18n-status`: how far each locale's catalog has got, against the source catalog that
// extraction last wrote. It reads the catalogs only: nothing is built.

import { type CatalogProgress, catalogProgress } from "@tinker/compiler";
import type { I18nSettings } from "./i18n.ts";

/** How many missing messages a locale's line names before it says how many more there are. */
const NAMED = 10;

/**
 * One line per locale other than the source locale: how many of its messages are translated, and
 * which are not.
 *
 * @param root The folder of the app.
 * @param settings The i18n settings of the app.
 * @returns The lines, in tinker.json's order.
 * @throws If a catalog or the source catalog is not valid XLIFF, or the source catalog is missing.
 */
export function statusLines(root: string, settings: I18nSettings): string[] {
  return settings.locales
    .filter((entry) => entry.locale !== settings.sourceLocale)
    .map((entry) => describeProgress(entry.locale, catalogProgress(root, entry.locale)));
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
