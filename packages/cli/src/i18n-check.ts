// The check that the app's catalogs are up to date: extraction is run, and the catalogs it would
// write are compared with the ones in i18n/. The files are put back as they were, so a check never
// changes the working tree. A catalog that extraction would change, add or remove is a drift.

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** The catalog files of the app, by name, with their content. */
type Catalogs = Map<string, string>;

/**
 * The catalog files in `i18n/`, read as text.
 *
 * @param dir The `i18n/` folder.
 * @returns The files, by name; empty when the folder is not there.
 */
function readCatalogs(dir: string): Catalogs {
  const files: Catalogs = new Map();
  if (!existsSync(dir)) {
    return files;
  }
  for (const name of readdirSync(dir)
    .filter((file) => file.endsWith(".xlf"))) {
    files.set(name, readFileSync(join(dir, name), "utf8"));
  }
  return files;
}

/**
 * Puts the catalogs back as they were: the files that extraction wrote are removed, the others
 * restored, and the folder is removed when it was not there before.
 *
 * @param dir The `i18n/` folder.
 * @param before The catalogs as they were before the extraction.
 * @param existed Whether the folder was there before the extraction.
 */
function restoreCatalogs(dir: string, before: Catalogs, existed: boolean): void {
  if (!existed) {
    rmSync(dir, { recursive: true, force: true });
    return;
  }
  for (const name of readCatalogs(dir)
    .keys()) {
    if (!before.has(name)) {
      rmSync(join(dir, name));
    }
  }
  for (const [name, content] of before) {
    writeFileSync(join(dir, name), content);
  }
}

/**
 * The catalogs that extraction would change, add or remove. Extraction runs, and then the catalogs
 * are put back as they were, even when it fails.
 *
 * @param root The folder of the app.
 * @param extract Runs the extraction, which writes the catalogs of the app.
 * @returns The names of the catalog files that differ, in order; empty when they are up to date.
 * @throws If the extraction fails. The catalogs are put back first.
 */
export async function catalogDrift(root: string, extract: () => Promise<void>): Promise<string[]> {
  const dir = join(root, "i18n");
  const existed = existsSync(dir);
  const before = readCatalogs(dir);
  try {
    await extract();
    const after = readCatalogs(dir);
    const names = new Set([...before.keys(), ...after.keys()]);
    return [...names]
      .filter((name) => before.get(name) !== after.get(name))
      .sort();
  } finally {
    restoreCatalogs(dir, before, existed);
  }
}
