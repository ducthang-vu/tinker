// The catalog files of the app: `i18n/messages.xlf`, the source catalog that extraction writes, and
// `i18n/messages.<locale>.xlf`, the translated catalog of each locale that a build reads. Both are
// XLIFF (see xliff.ts), of either version.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Message, messageTextOf, type Translations } from "./markers.ts";
import { readXliff, writeXliff, type XliffVersion } from "./xliff.ts";

/**
 * The file of the translated catalog of a locale.
 *
 * @param root The folder of the app.
 * @param locale The locale, such as `fr`.
 * @returns The path, `<root>/i18n/messages.<locale>.xlf`.
 */
export function localeCatalogPath(root: string, locale: string): string {
  return join(root, "i18n", `messages.${locale}.xlf`);
}

/**
 * The file of the source catalog that extraction writes.
 *
 * @param root The folder of the app.
 * @returns The path, `<root>/i18n/messages.xlf`.
 */
export function sourceCatalogPath(root: string): string {
  return join(root, "i18n", "messages.xlf");
}

/**
 * The translations in the catalog of a locale: the target of each unit that has one, by id.
 *
 * @param root The folder of the app.
 * @param locale The locale.
 * @returns The translations, or undefined when the app has no catalog for the locale.
 * @throws If the catalog file is not valid XLIFF.
 */
export function translationsIn(root: string, locale: string): Translations | undefined {
  const file = localeCatalogPath(root, locale);
  if (!existsSync(file)) {
    return undefined;
  }
  const catalog = readXliff(readFileSync(file, "utf8"));
  return new Map(catalog.units.flatMap((unit) =>
    unit.target === undefined ? [] : [[unit.id, unit.target] as const]));
}

/**
 * The messages of several templates as one list: a message found twice is listed once. The list is
 * sorted by id, so a catalog is the same whichever order the templates were read in.
 *
 * @param messages The messages, in the order they were found.
 * @returns The messages, with one per id, sorted by id.
 * @throws If two messages have one id and different texts.
 */
export function mergeMessages(messages: readonly Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const message of messages) {
    const seen = byId.get(message.id);
    if (seen === undefined) {
      byId.set(message.id, message);
    } else if (messageTextOf(seen.parts) !== messageTextOf(message.parts)) {
      throw new Error(`The i18n id "${message.id}" is used for two different texts`);
    }
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * The source catalog: every message, with no target.
 *
 * @param messages The messages, one per id.
 * @param version The XLIFF version to write.
 * @param sourceLocale The locale the messages are written in.
 * @returns The XLIFF document.
 */
export function sourceCatalogText(
  messages: readonly Message[],
  version: XliffVersion,
  sourceLocale: string,
): string {
  return writeXliff({ version, sourceLocale, units: messages });
}

/** What an update of a locale catalog did: the new text, and the ids added and removed. */
export interface CatalogUpdate {
  readonly text: string;
  /** Messages the source has that the catalog did not: they have no translation yet. */
  readonly added: readonly string[];
  /** Messages the catalog had that the source no longer has: they are dropped. */
  readonly removed: readonly string[];
}

/**
 * Brings a locale's catalog in line with the source messages. Each message keeps its translation
 * when the catalog has one; a new message is added with none; a message the source no longer has
 * is dropped. The catalog keeps its version and its locales.
 *
 * @param text The catalog as it is.
 * @param messages The source messages, one per id.
 * @returns The new text, and what changed.
 * @throws If the catalog is not valid XLIFF.
 */
export function updateLocaleCatalog(text: string, messages: readonly Message[]): CatalogUpdate {
  const catalog = readXliff(text);
  const targets = new Map(catalog.units.flatMap((unit) =>
    unit.target === undefined ? [] : [[unit.id, unit.target] as const]));
  const existing = new Set(catalog.units.map((unit) => unit.id));
  const wanted = new Set(messages.map((message) => message.id));
  const units = messages.map((message) => {
    const target = targets.get(message.id);
    return target === undefined ? message : { ...message, target };
  });
  return {
    text: writeXliff({
      version: catalog.version,
      sourceLocale: catalog.sourceLocale,
      ...(catalog.targetLocale === undefined ? {} : { targetLocale: catalog.targetLocale }),
      units,
    }),
    added: messages.map((message) => message.id)
      .filter((id) => !existing.has(id)),
    removed: [...existing].filter((id) => !wanted.has(id)),
  };
}

/** What an update of one locale's catalog file changed. */
export interface CatalogChange {
  /** The locale of the file. */
  readonly locale: string;
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

/** A locale's catalog file: `messages.<locale>.xlf`. */
const LOCALE_FILE = /^messages\..+\.xlf$/;

/**
 * Updates every locale catalog in `<root>/i18n` against the source messages (see
 * updateLocaleCatalog), and writes back the ones that change. The source catalog is not touched.
 *
 * @param root The folder of the app.
 * @param messages The source messages, one per id.
 * @param locales The configured locales: the catalogs of other locales are left as they are.
 * @returns What changed, per locale; empty when no locale catalog changes.
 * @throws If a locale catalog is not valid XLIFF.
 */
export function updateLocaleCatalogs(
  root: string,
  messages: readonly Message[],
  locales: readonly string[],
): CatalogChange[] {
  const folder = join(root, "i18n");
  if (!existsSync(folder)) {
    return [];
  }
  return readdirSync(folder)
    .filter((name) => LOCALE_FILE.test(name) && locales.includes(localeOfFile(name)))
    .flatMap((name) => {
      const file = join(folder, name);
      const original = readFileSync(file, "utf8");
      const update = updateLocaleCatalog(original, messages);
      if (update.text !== original) {
        writeFileSync(file, update.text);
      }
      if (update.added.length === 0 && update.removed.length === 0) {
        return [];
      }
      return [{ locale: localeOfFile(name), added: update.added, removed: update.removed }];
    });
}

/**
 * Creates the catalog of each configured locale that has none: every message, with no translation
 * yet, in the version of the source catalog. The source locale is translated from the templates
 * themselves, so it gets no catalog.
 *
 * @param root The folder of the app.
 * @param locales The configured locales, the source locale included.
 * @param messages The source messages, one per id.
 * @param version The XLIFF version of the new catalogs.
 * @param sourceLocale The locale the messages are written in.
 * @returns The locales whose catalog was created.
 */
export function createMissingLocaleCatalogs(
  root: string,
  locales: readonly string[],
  messages: readonly Message[],
  version: XliffVersion,
  sourceLocale: string,
): string[] {
  return locales
    .filter((locale) => locale !== sourceLocale && !existsSync(localeCatalogPath(root, locale)))
    .map((locale) => {
      writeFileSync(localeCatalogPath(root, locale), writeXliff({
        version,
        sourceLocale,
        targetLocale: locale,
        units: messages,
      }));
      return locale;
    });
}

/**
 * The locales of the catalog files in `<root>/i18n` that the app no longer configures. Their files
 * are left as they are: the build does not read them.
 *
 * @param root The folder of the app.
 * @param locales The configured locales, the source locale included.
 * @returns The locales of the unconfigured files.
 */
export function unconfiguredLocaleCatalogs(root: string, locales: readonly string[]): string[] {
  const folder = join(root, "i18n");
  if (!existsSync(folder)) {
    return [];
  }
  return readdirSync(folder)
    .filter((name) => LOCALE_FILE.test(name))
    .map(localeOfFile)
    .filter((locale) => !locales.includes(locale));
}

/**
 * The locale of a catalog file: `messages.<locale>.xlf` is `<locale>`.
 *
 * @param name The file's name.
 * @returns The locale.
 */
function localeOfFile(name: string): string {
  return name.slice("messages.".length, -".xlf".length);
}
