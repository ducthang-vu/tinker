// How far each locale's catalog has got: its messages against the source catalog, and which of
// them have no translation yet. The source catalog is what extraction last wrote, so the progress
// is against the messages as of that extraction.

import { existsSync, readFileSync } from "node:fs";
import { sourceCatalogPath, translationsIn } from "./catalog.ts";
import { readXliff } from "./xliff.ts";

/** The progress of a locale's catalog. */
export interface CatalogProgress {
  /** The messages of the source catalog, translated or not. */
  readonly total: number;
  /** The ids of the messages with no translation in the locale's catalog, in the source's order. */
  readonly missing: readonly string[];
}

/**
 * The progress of a locale's catalog against the source catalog.
 *
 * @param root The folder of the app.
 * @param locale The locale, other than the source locale.
 * @returns The progress, or undefined when the app has no catalog for the locale.
 * @throws If the source catalog is missing (extraction writes it), or either catalog is not valid
 * XLIFF.
 */
export function catalogProgress(root: string, locale: string): CatalogProgress | undefined {
  const translations = translationsIn(root, locale);
  if (translations === undefined) {
    return undefined;
  }
  const source = sourceCatalogPath(root);
  if (!existsSync(source)) {
    throw new Error(`${source} is missing: run extract-i18n first`);
  }
  const ids = readXliff(readFileSync(source, "utf8")).units.map((unit) => unit.id);
  return {
    total: ids.length,
    missing: ids.filter((id) => !translations.has(id)),
  };
}
