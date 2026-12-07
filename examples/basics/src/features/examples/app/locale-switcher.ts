// The language switcher: a link to the same page in each locale. Each locale is its own build,
// served from its own folder, so a link is a plain link (a full page load), not a router link.

import { Component, computed, inject } from "@tinker/core";
import { Router } from "@tinker/router";

/** A locale of the app: its language code, the folder it is served from, and its name in itself. */
export interface Locale {
  readonly id: string;
  readonly path: string;
  readonly label: string;
}

/** A configured locale, as the CLI defines it from tinker.json: `{ id, path }`. */
interface ConfiguredLocale {
  readonly id: string;
  readonly path: string;
}

// The CLI defines the configured locales for each build and for the dev server (see the CLI's
// `appGlobals`), so the app lists the locales of tinker.json without a copy of them. A unit test
// defines none, and then the app has English only.
declare const __TINKER_LOCALES__: readonly ConfiguredLocale[];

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

/** The locales of the app, in tinker.json's order. */
export const LOCALES: readonly Locale[] = (typeof __TINKER_LOCALES__ === "undefined"
  ? [{ id: "en", path: "" }]
  : __TINKER_LOCALES__)
  .map((locale) => ({ ...locale, label: nameOf(locale.id) }));

/** The folder a locale is served from, ending in "/", or "" for the root locale. */
function folderOf(locale: Locale): string {
  return locale.path === "" ? "" : `${locale.path}/`;
}

/**
 * The link to a page of the app in another locale. The page's base is the folder of its own
 * locale, so the folder of the site is that base without the current locale's folder.
 *
 * @param pageBase The page's `<base>` as an absolute URL, such as "https://site/it/".
 * @param current The locale of the page.
 * @param target The locale to link to.
 * @param appPath The page's path inside the app, such as "/guides".
 * @returns The URL of the same page in the target locale.
 */
export function localeHref(
  pageBase: string,
  current: Locale,
  target: Locale,
  appPath: string,
): string {
  const site = pageBase.slice(0, pageBase.length - folderOf(current).length);
  return site + folderOf(target) + appPath.replace(/^\//, "");
}

@Component({
  selector: "tk-locale-switcher",
  template: `
    <nav class="locales" aria-label="Language" i18n-aria-label="@@locale.label">
      @map links(); let link {
        <a [href]="link.href" [class.current]="link.current" [lang]="link.id">{{ link.label }}</a>
      }
    </nav>
  `,
})
export class LocaleSwitcher {
  private readonly router = inject(Router);
  private readonly current
    = LOCALES.find((locale) => locale.id === document.documentElement.lang) ?? LOCALES[0]!;

  readonly links = computed(() => {
    const appPath = this.router.url()
      .format();
    return LOCALES.map((target) => ({
      id: target.id,
      label: target.label,
      href: localeHref(document.baseURI, this.current, target, appPath),
      current: target.id === this.current.id,
    }));
  });
}
