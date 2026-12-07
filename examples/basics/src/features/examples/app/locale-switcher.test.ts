import { afterEach, describe, expect, test } from "vitest";
import { Component } from "@tinker/core";
import { provideRouter } from "@tinker/router";
import { TestBed } from "@tinker/testing";
import { LOCALES, LocaleSwitcher, localeHref } from "./locale-switcher.ts";

const EN = LOCALES[0]!;
const IT = LOCALES[1]!;

// A stub page, so the switcher is tested over a route it does not share with the guides.
@Component({ selector: "tk-stub-guides", template: "<h1>Guides stub</h1>" })
class GuidesStub {}

const ROUTES = [
  { path: "guides", component: GuidesStub },
  { path: "**", component: GuidesStub },
];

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
