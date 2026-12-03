import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  localeCatalogPath,
  mergeMessages,
  sourceCatalogPath,
  sourceCatalogText,
  translationsIn,
} from "./catalog.ts";
import type { Message, Part } from "./markers.ts";
import { writeXliff } from "./xliff.ts";

const text = (value: string): Part => ({ kind: "text", value });

const MESSAGE: Message = { id: "a", meaning: "", description: "", parts: [text("Save")] };

describe("the catalog paths", () => {
  test("the source catalog is messages.xlf, and a locale's is messages.<locale>.xlf, under i18n", () => {
    expect(sourceCatalogPath("/app"))
      .toBe(join("/app", "i18n", "messages.xlf"));
    expect(localeCatalogPath("/app", "fr"))
      .toBe(join("/app", "i18n", "messages.fr.xlf"));
  });
});

describe("translationsIn", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-catalog-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("is undefined when the locale has no catalog", () => {
    expect(translationsIn(root, "fr"))
      .toBeUndefined();
  });

  test("maps each translated unit's id to its target, and leaves out units with no target", () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      targetLocale: "fr",
      units: [
        { ...MESSAGE, target: [text("Enregistrer")] },
        { ...MESSAGE, id: "b" },
      ],
    }));
    const translations = translationsIn(root, "fr");
    expect([...translations!.keys()])
      .toEqual(["a"]);
    expect(translations!.get("a"))
      .toEqual([text("Enregistrer")]);
  });
});

describe("mergeMessages", () => {
  test("lists a message found twice once", () => {
    expect(mergeMessages([MESSAGE, { ...MESSAGE }]))
      .toEqual([MESSAGE]);
  });

  test("keeps messages with different ids", () => {
    expect(mergeMessages([MESSAGE, { ...MESSAGE, id: "b" }]))
      .toHaveLength(2);
  });

  test("refuses two messages with one id and different texts", () => {
    expect(() => mergeMessages([MESSAGE, { ...MESSAGE, parts: [text("Other")] }]))
      .toThrow("The i18n id \"a\" is used for two different texts");
  });
});

describe("sourceCatalogText", () => {
  test("writes every message with no target, in the version asked for", () => {
    const xml = sourceCatalogText([MESSAGE], "1.2", "en");
    expect(xml)
      .toContain("source-language=\"en\"");
    expect(xml)
      .toContain("<source>Save</source>");
    expect(xml).not.toContain("<target>");
  });
});
