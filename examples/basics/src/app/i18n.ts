// The i18n facade of the app: its languages, and the language of the page. A component injects
// `I18n` for these, so it does not read the build's globals or the page itself.

import { DOCUMENT, inject, Injectable } from "@tinker/core";

/** A language of the app: its code, the folder its build is served from, and its name in itself. */
export interface Lang {
  readonly id: string;
  readonly path: string;
  readonly label: string;
}

/** A locale as tinker.json gives it: its code, and the folder it is served from. */
interface LocaleSetting {
  readonly id: string;
  readonly path: string;
}

// The CLI defines the configured locales of each build and of the dev server (see the CLI's
// `appGlobals`). A unit test defines none, and then the app has English only.
declare const __TINKER_LOCALES__: readonly LocaleSetting[];

/**
 * The name of a language in that language, capitalised: "English", "Italiano".
 *
 * @param id The language code, such as "it".
 * @returns The name.
 */
export function nameOf(id: string): string {
  const name = new Intl.DisplayNames([id], { type: "language" })
    .of(id) ?? id;
  return name.charAt(0)
    .toUpperCase() + name.slice(1);
}

/**
 * The names of the app's languages, written out. Building an `Intl.DisplayNames` loads the
 * browser's language data, which costs a few tens of milliseconds on a slow phone, and the locale
 * switcher shows every name on every page. A test checks that each name is what `nameOf` gives.
 */
export const NAMES: Readonly<Record<string, string>> = { en: "English", it: "Italiano" };

/**
 * The label of a language: its written-out name, or `nameOf` for a language not in `NAMES`.
 *
 * @param id The language code, such as "it".
 * @returns The name of the language in that language.
 */
export function labelOf(id: string): string {
  return NAMES[id] ?? nameOf(id);
}

const SETTINGS: readonly LocaleSetting[] = typeof __TINKER_LOCALES__ === "undefined"
  ? [{ id: "en", path: "" }]
  : __TINKER_LOCALES__;

const LANGS: readonly Lang[] = SETTINGS.map((setting) => ({
  ...setting,
  label: labelOf(setting.id),
}));

/**
 * The link to a page of the app in another language. A build is served from its language's folder
 * under the site: a page of a language with a folder is one folder below the site, and a page of
 * the root language is at the site itself.
 *
 * @param pageBase The page's `<base>` as an absolute URL, such as "https://site/it/".
 * @param current The language of the page.
 * @param target The language to link to.
 * @param appPath The page's path inside the app, such as "/guides".
 * @returns The URL of the same page in the target language.
 */
export function localeHref(pageBase: string, current: Lang, target: Lang, appPath: string): string {
  const site = new URL(current.path === "" ? "./" : "../", pageBase);
  const folder = new URL(target.path === "" ? "" : `${target.path}/`, site);
  return new URL(appPath.replace(/^\//, ""), folder).href;
}

@Injectable({ providedIn: "root" })
export class I18n {
  /** The languages of the app, in tinker.json's order. */
  readonly langs: readonly Lang[] = LANGS;
  /** The language of this page: the one its `lang` attribute names, or the first one. */
  private readonly page = inject(DOCUMENT);
  readonly currentLang: Lang = LANGS.find((lang) => lang.id === this.page.documentElement.lang)
    ?? LANGS[0]!;

  private readonly pageBase = this.page.baseURI;

  /**
   * The URL of a page of the app in another language, so a link to it is a plain link.
   *
   * @param target The language to link to.
   * @param appPath The page's path inside the app, such as "/guides".
   * @returns The URL of the same page in the target language.
   */
  hrefIn(target: Lang, appPath: string): string {
    return localeHref(this.pageBase, this.currentLang, target, appPath);
  }
}
