import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { statusReport } from "./i18n-status.ts";
import type { I18nSettings } from "./i18n.ts";

const SETTINGS: I18nSettings = {
  sourceLocale: "en",
  locales: [
    { locale: "en", path: "" },
    { locale: "fr", path: "fr" },
    { locale: "it", path: "it" },
  ],
};

/**
 * The XLIFF 2.0 text of a catalog: each message is `[id]` (untranslated) or `[id, translation]`.
 */
function xliff(units: readonly (readonly [string, string?])[]): string {
  const body = units.map(([id, target]) => target === undefined
    ? `<unit id="${id}"><segment><source>${id}</source></segment></unit>`
    : `<unit id="${id}"><segment><source>${id}</source><target>${target}</target></segment></unit>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<xliff xmlns="urn:oasis:names:tc:xliff:document:2.0" version="2.0" srcLang="en">
<file id="f">
${body}
</file>
</xliff>
`;
}

const sourceFile = (root: string) => join(root, "i18n", "messages.xlf");
const localeFile = (root: string, locale: string) => join(root, "i18n", `messages.${locale}.xlf`);

describe("statusReport", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-status-"));
    mkdirSync(join(root, "i18n"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("says how many messages a locale has translated, and names those missing", () => {
    writeFileSync(sourceFile(root), xliff([["a"], ["b"], ["c"]]));
    writeFileSync(localeFile(root, "fr"), xliff([["a"], ["b"], ["c", "Fermer"]]));
    expect(statusReport(root, SETTINGS).lines
      .slice(0, 1))
      .toEqual(["fr: 1 of 3 translated; missing a, b"]);
  });

  test("a locale with no catalog yet is told how to create one", () => {
    writeFileSync(sourceFile(root), xliff([["a"]]));
    expect(statusReport(root, SETTINGS).lines)
      .toContain("it: no catalog yet; tinker extract-i18n creates it");
  });

  test("a locale with every message translated is complete", () => {
    writeFileSync(sourceFile(root), xliff([["a"], ["b"]]));
    writeFileSync(localeFile(root, "fr"), xliff([["a", "Un"], ["b", "Deux"]]));
    expect(statusReport(root, SETTINGS).lines[0])
      .toBe("fr: all 2 translated");
  });

  test("a source catalog with no messages has nothing to translate", () => {
    writeFileSync(sourceFile(root), xliff([]));
    writeFileSync(localeFile(root, "fr"), xliff([]));
    expect(statusReport(root, SETTINGS).lines[0])
      .toBe("fr: no messages in the source catalog");
  });

  test("names the first ten missing messages, and says how many more are missing", () => {
    const ids = Array.from({ length: 12 }, (_, index) => `m${index}`);
    writeFileSync(sourceFile(root), xliff(ids.map((id) => [id])));
    writeFileSync(localeFile(root, "fr"), xliff(ids.map((id) => [id])));
    expect(statusReport(root, SETTINGS).lines[0])
      .toBe("fr: 0 of 12 translated; missing m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, and 2 more");
  });

  test("the source locale has no line", () => {
    writeFileSync(sourceFile(root), xliff([["a"]]));
    expect(statusReport(root, SETTINGS).lines
      .some((line) => line.startsWith("en:")))
      .toBe(false);
  });
});
