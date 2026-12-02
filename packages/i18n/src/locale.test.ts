import { afterEach, describe, expect, test, vi } from "vitest";
import { browserLocale, buildLocale } from "./locale.ts";

describe("buildLocale", () => {
  afterEach(() => {
    delete (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__;
  });

  test("is undefined when the build set no locale", () => {
    expect(buildLocale())
      .toBeUndefined();
  });

  test("is the locale the build set", () => {
    (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__ = "fr";
    expect(buildLocale())
      .toBe("fr");
  });

  test("is undefined when the build set something that is not a string", () => {
    (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__ = 3;
    expect(buildLocale())
      .toBeUndefined();
  });
});

describe("browserLocale", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("is the language of the browser", () => {
    vi.stubGlobal("navigator", { language: "fr-FR" });
    expect(browserLocale())
      .toBe("fr-FR");
  });

  test("is English where there is no browser", () => {
    vi.stubGlobal("navigator", undefined);
    expect(browserLocale())
      .toBe("en");
  });
});
