import { afterEach, describe, expect, test, vi } from "vitest";
import { DOCUMENT, inject, Injector, provide, runInInjectionContext } from "@tinker/core";
import { I18n, labelOf, localeHref, NAMES, nameOf } from "./i18n.ts";

/** An I18n from an injector that provides the page as DOCUMENT. */
function i18n(): I18n {
  const { injector } = Injector.create({
    providers: [I18n, provide(DOCUMENT, { useValue: document })],
  });
  return runInInjectionContext(injector, () => inject(I18n));
}

// The languages the build defines, as tinker.json gives them (see i18n.ts).
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).__TINKER_LOCALES__ = [
    { id: "en", path: "" },
    { id: "it", path: "it" },
  ];
});

afterEach(() => {
  document.documentElement.lang = "en";
});

describe("I18n", () => {
  test("langs are the languages the build defines, named in their own language", () => {
    expect(i18n().langs.map((lang) => [lang.id, lang.path, lang.label]))
      .toEqual([["en", "", "English"], ["it", "it", "Italiano"]]);
  });

  test("currentLang is the language the page's lang attribute names", () => {
    document.documentElement.lang = "it";
    expect(i18n().currentLang.id)
      .toBe("it");
  });

  test("currentLang falls back to the first language", () => {
    document.documentElement.lang = "de";
    expect(i18n().currentLang.id)
      .toBe("en");
  });

  test("nameOf names a language in itself, capitalised", () => {
    expect(nameOf("en"))
      .toBe("English");
    expect(nameOf("it"))
      .toBe("Italiano");
  });
});

describe("localeHref", () => {
  const EN = { id: "en", path: "", label: "English" };
  const IT = { id: "it", path: "it", label: "Italiano" };

  test("links from the root language to another language's folder", () => {
    expect(localeHref("https://site.test/", EN, IT, "/guides"))
      .toBe("https://site.test/it/guides");
  });

  test("links from another language back to the root language", () => {
    expect(localeHref("https://site.test/it/", IT, EN, "/guides"))
      .toBe("https://site.test/guides");
  });

  test("keeps the folder the site is served under", () => {
    expect(localeHref("https://site.test/tinker/it/", IT, EN, "/"))
      .toBe("https://site.test/tinker/");
    expect(localeHref("https://site.test/tinker/", EN, IT, "/api"))
      .toBe("https://site.test/tinker/it/api");
  });
});

describe("labelOf", () => {
  test("each written-out name is the name Intl gives", () => {
    Object.entries(NAMES)
      .forEach(([id, name]) => expect(name)
        .toBe(nameOf(id)));
  });

  test("a language without a written-out name is named by Intl", () => {
    expect(labelOf("de"))
      .toBe("Deutsch");
  });
});
