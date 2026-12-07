import { afterEach, describe, expect, test, vi } from "vitest";
import { Component } from "@tinker/core";
import { provideRouter } from "@tinker/router";
import { TestBed } from "@tinker/testing";
import { LOCALES, LocaleSwitcher, localeHref, nameOf } from "./locale-switcher.ts";

// The locales the build defines, as tinker.json gives them (see locale-switcher.ts).
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).__TINKER_LOCALES__ = [
    { id: "en", path: "" },
    { id: "it", path: "it" },
  ];
});

const EN = LOCALES[0]!;
const IT = LOCALES[1]!;

// A stub page, so the switcher is tested over a route it does not share with the guides.
@Component({ selector: "tk-stub-guides", template: "<h1>Guides stub</h1>" })
class GuidesStub {}

const ROUTES = [
  { path: "guides", component: GuidesStub },
  { path: "**", component: GuidesStub },
];

describe("the locales", () => {
  test("are the locales the build defines, named in their own language", () => {
    expect(LOCALES.map((locale) => [locale.id, locale.path, locale.label]))
      .toEqual([["en", "", "English"], ["it", "it", "Italiano"]]);
  });

  test("a build that defines none has English only", async () => {
    vi.resetModules();
    const globals = globalThis as Record<string, unknown>;
    const saved = globals.__TINKER_LOCALES__;
    delete globals.__TINKER_LOCALES__;
    try {
      const plain = await import("./locale-switcher.ts");
      expect(plain.LOCALES.map((locale) => locale.id))
        .toEqual(["en"]);
    } finally {
      globals.__TINKER_LOCALES__ = saved;
      vi.resetModules();
    }
  });

  test("nameOf names a language in itself, capitalised", () => {
    expect(nameOf("en"))
      .toBe("English");
    expect(nameOf("it"))
      .toBe("Italiano");
  });
});

describe("localeHref", () => {
  test("links from the root locale to another locale's folder", () => {
    expect(localeHref("https://site.test/", EN, IT, "/guides"))
      .toBe("https://site.test/it/guides");
  });

  test("links from another locale back to the root locale", () => {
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

describe("the language switcher", () => {
  afterEach(() => {
    document.documentElement.lang = "en";
    document.querySelector("base")
      ?.remove();
    window.history.replaceState(null, "", "/");
  });

  test("links to the page of the URL in each locale, and marks the current one", () => {
    // The page of the Italian build: its <base> is the Italian folder, as the htmlLang plugin sets.
    const origin = window.location.origin;
    const base = document.createElement("base");
    base.setAttribute("href", `${origin}/it/`);
    document.head.append(base);
    document.documentElement.lang = "it";
    window.history.replaceState(null, "", "/guides");
    const fixture = TestBed.providers(...provideRouter(ROUTES))
      .component(LocaleSwitcher)
      .build();
    const english = fixture.root.query("a[lang=en]");
    const italian = fixture.root.query("a[lang=it]");
    expect(english.getAttribute("href"))
      .toBe(`${origin}/guides`);
    expect(italian.getAttribute("href"))
      .toBe(`${origin}/it/guides`);
    expect(italian.element.classList.contains("current"))
      .toBe(true);
    expect(english.element.classList.contains("current"))
      .toBe(false);
    fixture.destroy();
  });
});
