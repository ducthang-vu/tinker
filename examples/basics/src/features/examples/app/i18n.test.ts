import { afterEach, describe, expect, test, vi } from "vitest";
import { I18n, localeHref, nameOf } from "./i18n.ts";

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
    expect(new I18n().langs.map((lang) => [lang.id, lang.path, lang.label]))
      .toEqual([["en", "", "English"], ["it", "it", "Italiano"]]);
  });

  test("currentLang is the language the page's lang attribute names", () => {
    document.documentElement.lang = "it";
    expect(new I18n().currentLang.id)
      .toBe("it");
  });

  test("currentLang falls back to the first language", () => {
    document.documentElement.lang = "de";
    expect(new I18n().currentLang.id)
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
