// The catalog files of the app: `i18n/messages.xlf`, the source catalog that extraction writes, and
// `i18n/messages.<locale>.xlf`, the translated catalog of each locale that a build reads. Both are
// XLIFF (see xliff.ts), of either version.

import { existsSync, readFileSync } from "node:fs";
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
 * The messages of several templates as one list: a message found twice is listed once.
 *
 * @param messages The messages, in the order they were found.
 * @returns The messages, with one per id.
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
  return [...byId.values()];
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
