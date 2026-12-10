import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { localeBuilds, type I18nSettings, parseI18n, readI18n } from "./i18n.ts";

const VALID = {
  sourceLocale: "en",
  locales: { "en": { path: "" }, "fr": { path: "fr" }, "pt-BR": { path: "br" } },
};

describe("parseI18n", () => {
  test("is undefined when the app has no i18n settings", () => {
    expect(parseI18n(undefined, "tinker.json"))
      .toBeUndefined();
  });

  test("reads the source locale and each locale with its path, in order", () => {
    expect(parseI18n(VALID, "tinker.json"))
      .toEqual({
        sourceLocale: "en",
        locales: [
          { locale: "en", path: "" },
          { locale: "fr", path: "fr" },
          { locale: "pt-BR", path: "br" },
        ],
      });
  });

  test("refuses settings that are not an object", () => {
    expect(() => parseI18n("en", "tinker.json"))
      .toThrow("tinker.json: \"i18n\" must be an object");
    expect(() => parseI18n([], "tinker.json"))
      .toThrow("tinker.json: \"i18n\" must be an object");
  });

  test("refuses a source locale that is not a locale code", () => {
    expect(() => parseI18n({ ...VALID, sourceLocale: 3 }, "f.json"))
      .toThrow("f.json: \"i18n.sourceLocale\" must be a locale code");
    expect(() => parseI18n({ ...VALID, sourceLocale: "english" }, "f.json"))
      .toThrow("\"i18n.sourceLocale\" must be a locale code");
  });

  test("refuses locales that are missing or empty", () => {
    expect(() => parseI18n({ sourceLocale: "en", locales: [] }, "f.json"))
      .toThrow("\"i18n.locales\" must be an object with at least one locale");
    expect(() => parseI18n({ sourceLocale: "en", locales: {} }, "f.json"))
      .toThrow("\"i18n.locales\" must be an object with at least one locale");
    expect(() => parseI18n({ sourceLocale: "en" }, "f.json"))
      .toThrow("\"i18n.locales\" must be an object with at least one locale");
  });

  test("refuses a locale key that is not a locale code", () => {
    expect(() => parseI18n({ sourceLocale: "en", locales: { "en": { path: "" }, "not a code": { path: "x" } } }, "f.json"))
      .toThrow("\"i18n.locales\" has \"not a code\", which is not a locale code");
  });

  test("refuses a locale without a path, or with a path that is not a URL segment", () => {
    expect(() => parseI18n({ sourceLocale: "en", locales: { en: {} } }, "f.json"))
      .toThrow("\"i18n.locales.en.path\" must be letters, digits");
    expect(() => parseI18n({ sourceLocale: "en", locales: { en: "" } }, "f.json"))
      .toThrow("\"i18n.locales.en.path\" must be letters, digits");
    expect(() => parseI18n({ sourceLocale: "en", locales: { en: { path: "a/b" } } }, "f.json"))
      .toThrow("\"i18n.locales.en.path\"");
  });

  test("refuses two locales with the same path", () => {
    expect(() => parseI18n({ sourceLocale: "en", locales: { en: { path: "x" }, fr: { path: "x" } } }, "f.json"))
      .toThrow("the path \"x\" is used by more than one locale");
  });

  test("refuses a source locale that is not one of the locales", () => {
    expect(() => parseI18n({ sourceLocale: "de", locales: { fr: { path: "fr" } } }, "f.json"))
      .toThrow("\"i18n.sourceLocale\" is \"de\", but it is not one of \"i18n.locales\"");
  });
});

describe("localeBuilds", () => {
  const settings = parseI18n(VALID, "tinker.json") as I18nSettings;

  test("builds every locale: the root to dist, the others to dist/<path> under the base", () => {
    expect(localeBuilds(settings, "/"))
      .toEqual([
        { locale: "en", path: "", base: "/", outDir: "dist" },
        { locale: "fr", path: "fr", base: "/fr/", outDir: "dist/fr" },
        { locale: "pt-BR", path: "br", base: "/br/", outDir: "dist/br" },
      ]);
  });

  test("puts each path under the given base", () => {
    expect(localeBuilds(settings, "/tinker/")[1])
      .toEqual({
        locale: "fr",
        path: "fr",
        base: "/tinker/fr/",
        outDir: "dist/fr",
      });
    expect(localeBuilds(settings, "/tinker/")[0]!.base)
      .toBe("/tinker/");
  });

  test("builds only the given locale", () => {
    expect(localeBuilds(settings, "/", "fr"))
      .toEqual([
        { locale: "fr", path: "fr", base: "/fr/", outDir: "dist/fr" },
      ]);
  });

  test("refuses a locale that is not configured", () => {
    expect(() => localeBuilds(settings, "/", "de"))
      .toThrow("\"de\" is not one of \"i18n.locales\" in tinker.json");
  });
});

describe("readI18n", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-i18n-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("is undefined when there is no tinker.json", () => {
    expect(readI18n(root))
      .toBeUndefined();
  });

  test("is undefined when tinker.json has no i18n", () => {
    writeFileSync(join(root, "tinker.json"), JSON.stringify({ prefix: "app" }));
    expect(readI18n(root))
      .toBeUndefined();
  });

  test("reads the i18n settings of tinker.json", () => {
    writeFileSync(join(root, "tinker.json"), JSON.stringify({ prefix: "app", i18n: VALID }));
    expect(readI18n(root)?.locales.map((entry) => entry.locale))
      .toEqual(["en", "fr", "pt-BR"]);
  });

  test("names tinker.json when its settings are wrong", () => {
    writeFileSync(join(root, "tinker.json"), JSON.stringify({ i18n: "nope" }));
    expect(() => readI18n(root))
      .toThrow("tinker.json: \"i18n\" must be an object");
  });

  test("is undefined when tinker.json is a JSON value that is not an object", () => {
    writeFileSync(join(root, "tinker.json"), JSON.stringify([1, 2]));
    expect(readI18n(root))
      .toBeUndefined();
  });
});
