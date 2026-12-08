import { afterEach, describe, expect, test, vi } from "vitest";
import { provideRouter } from "@tinker/router";
import { Component } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { LocaleSwitcher } from "./locale-switcher.ts";

// The languages the build defines, as tinker.json gives them (see i18n.ts).
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).__TINKER_LOCALES__ = [
    { id: "en", path: "" },
    { id: "it", path: "it" },
  ];
});

// A stub page, so the switcher is tested over a route it does not share with the guides.
@Component({ selector: "tk-stub-guides", template: "<h1>Guides stub</h1>" })
class GuidesStub {}

const ROUTES = [
  { path: "guides", component: GuidesStub },
  { path: "**", component: GuidesStub },
];

describe("the language switcher", () => {
  afterEach(() => {
    document.documentElement.lang = "en";
    document.querySelector("base")
      ?.remove();
    window.history.replaceState(null, "", "/");
  });

  test("links to the page of the URL in each language, and marks the current one", () => {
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
