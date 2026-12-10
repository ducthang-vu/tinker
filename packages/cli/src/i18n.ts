// The i18n settings of an app, in its tinker.json: the locales it is built for, and the folder each
// one is served from. Each locale is one build of the app, so the list says how many builds
// `tinker build` makes, and each path is the URL segment that locale is served under.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** One locale the app is built for: its code, and the folder it is served from under the base. */
export interface LocaleSettings {
  readonly locale: string;
  /** The URL segment, such as `fr`; empty for the root, which the base alone serves. */
  readonly path: string;
}

/**
 * The i18n settings of an app: the locale its messages are written in, and the locales it is built
 * for.
 */
export interface I18nSettings {
  readonly sourceLocale: string;
  readonly locales: readonly LocaleSettings[];
}

/**
 * One build to make: its locale and URL segment, the base it is served under, and the folder it is
 * written to.
 */
export interface LocaleBuild {
  readonly locale: string;
  /** The URL segment of the locale, as in its settings; empty for the root. */
  readonly path: string;
  readonly base: string;
  /** The output folder, relative to the app's root: `dist`, or `dist/<path>`. */
  readonly outDir: string;
}

/** A locale code such as `en` or `pt-BR`: two or three letters, then optional subtags. */
const LOCALE_PATTERN = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/;

/** A URL segment: letters, digits, `-` and `_`. The empty string is the root. */
const PATH_PATTERN = /^[A-Za-z0-9_-]*$/;

/**
 * Reads and checks the `i18n` value of a tinker.json. It is undefined when the app has none, which
 * means one build. Throws when a setting is missing or wrong, naming the setting and the file.
 *
 * @param value The `i18n` value of the file, as parsed; undefined when the file has none.
 * @param file The name of the file, for the error messages.
 * @returns The settings, or undefined when `value` is undefined.
 * @throws If a setting is missing or wrong: a locale code, a path, or a source locale that is not
 *   one of the locales.
 */
export function parseI18n(value: unknown, file: string): I18nSettings | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new Error(`${file}: "i18n" must be an object`);
  }
  const { sourceLocale, locales } = value;
  if (typeof sourceLocale !== "string" || !LOCALE_PATTERN.test(sourceLocale)) {
    throw new Error(`${file}: "i18n.sourceLocale" must be a locale code, such as "en"`);
  }
  if (!isRecord(locales) || Object.keys(locales).length === 0) {
    throw new Error(`${file}: "i18n.locales" must be an object with at least one locale`);
  }
  const list: LocaleSettings[] = [];
  const paths = new Set<string>();
  for (const [locale, entry] of Object.entries(locales)) {
    if (!LOCALE_PATTERN.test(locale)) {
      throw new Error(`${file}: "i18n.locales" has "${locale}", which is not a locale code, such as "fr" or "pt-BR"`);
    }
    const path = isRecord(entry) ? entry.path : undefined;
    if (typeof path !== "string" || !PATH_PATTERN.test(path)) {
      throw new Error(`${file}: "i18n.locales.${locale}.path" must be letters, digits, "-" and "_" (or "" for the root)`);
    }
    if (paths.has(path)) {
      throw new Error(`${file}: "i18n.locales": the path "${path}" is used by more than one locale`);
    }
    paths.add(path);
    list.push({ locale, path });
  }
  if (!list.some((entry) => entry.locale === sourceLocale)) {
    throw new Error(`${file}: "i18n.sourceLocale" is "${sourceLocale}", but it is not one of "i18n.locales"`);
  }
  return { sourceLocale, locales: list };
}

/**
 * The i18n settings of the app in `root`, from its tinker.json.
 *
 * @param root The folder of the app.
 * @returns The settings, or undefined when there is no tinker.json or it has no `i18n`.
 * @throws If the file is not JSON, or its `i18n` settings are wrong.
 */
export function readI18n(root: string): I18nSettings | undefined {
  const file = join(root, "tinker.json");
  if (!existsSync(file)) {
    return undefined;
  }
  const settings: unknown = JSON.parse(readFileSync(file, "utf8"));
  return parseI18n(isRecord(settings) ? settings.i18n : undefined, "tinker.json");
}

/**
 * The builds to make: every configured locale, or only `locale` when it is given. A build of the
 * root path is written to `dist`, and any other to `dist/<path>`, under the base with the path as
 * a folder (so `/tinker/` and `fr` give `/tinker/fr/`).
 *
 * @param settings The i18n settings of the app.
 * @param base The folder the app is served under, starting and ending with `/`.
 * @param locale The one locale to build, or undefined for all of them.
 * @returns One build per locale, in the order of the settings.
 * @throws If `locale` is given and is not one of the configured locales.
 */
export function localeBuilds(
  settings: I18nSettings,
  base: string,
  locale?: string,
): readonly LocaleBuild[] {
  const chosen = locale === undefined
    ? settings.locales
    : settings.locales.filter((entry) => entry.locale === locale);
  if (chosen.length === 0) {
    throw new Error(`"${locale}" is not one of "i18n.locales" in tinker.json`);
  }
  return chosen.map(({ locale: code, path }) => ({
    locale: code,
    path,
    base: path === "" ? base : `${base}${path}/`,
    outDir: path === "" ? "dist" : join("dist", path),
  }));
}

/** Whether a value is a plain object (not null, not an array). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
