import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { localeCatalogPath, sourceCatalogPath } from "./catalog.ts";
import { catalogProgress } from "./progress.ts";
import type { Part } from "./markers.ts";
import { writeXliff } from "./xliff.ts";

const text = (value: string): Part => ({ kind: "text", value });

describe("catalogProgress", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-progress-"));
    mkdirSync(join(root, "i18n"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("a locale with no catalog has no progress", () => {
    writeFileSync(sourceCatalogPath(root), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      units: [{ id: "a", meaning: "", description: "", parts: [text("Save")] }],
    }));
    expect(catalogProgress(root, "fr"))
      .toBeUndefined();
  });

  test("counts the source's messages, and lists those with no translation, in the source's order", () => {
    writeFileSync(sourceCatalogPath(root), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      units: [
        { id: "a", meaning: "", description: "", parts: [text("Save")] },
        { id: "b", meaning: "", description: "", parts: [text("Open")] },
        { id: "c", meaning: "", description: "", parts: [text("Close")] },
      ],
    }));
    writeFileSync(localeCatalogPath(root, "fr"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      units: [
        { id: "c", meaning: "", description: "", parts: [text("Close")], target: [text("Fermer")] },
        { id: "a", meaning: "", description: "", parts: [text("Save")] },
        { id: "b", meaning: "", description: "", parts: [text("Open")] },
      ],
    }));
    expect(catalogProgress(root, "fr"))
      .toEqual({ total: 3, missing: ["a", "b"] });
  });

  test("a catalog with every message translated has nothing missing", () => {
    writeFileSync(sourceCatalogPath(root), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      units: [{ id: "a", meaning: "", description: "", parts: [text("Save")] }],
    }));
    writeFileSync(localeCatalogPath(root, "fr"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      units: [{ id: "a", meaning: "", description: "", parts: [text("Save")], target: [text("Salva")] }],
    }));
    expect(catalogProgress(root, "fr"))
      .toEqual({ total: 1, missing: [] });
  });

  test("refuses when the source catalog is missing, and says to extract", () => {
    writeFileSync(localeCatalogPath(root, "fr"), writeXliff({ version: "2.0", sourceLocale: "en", units: [] }));
    expect(() => catalogProgress(root, "fr"))
      .toThrow(`${sourceCatalogPath(root)} is missing: run extract-i18n first`);
  });
});
