import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  createMissingLocaleCatalogs,
  localeCatalogPath,
  mergeMessages,
  sourceCatalogPath,
  sourceCatalogText,
  translationsIn,
  unconfiguredLocaleCatalogs,
  updateLocaleCatalog,
  updateLocaleCatalogs,
} from "./catalog.ts";
import type { Message, Part } from "./markers.ts";
import { readXliff, writeXliff } from "./xliff.ts";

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

  test("sorts the messages by id, whichever order they were found in", () => {
    const b = { ...MESSAGE, id: "b" };
    const c = { ...MESSAGE, id: "c" };
    expect(mergeMessages([c, MESSAGE, b])
      .map((message) => message.id))
      .toEqual(["a", "b", "c"]);
    expect(mergeMessages([b, c, MESSAGE])
      .map((message) => message.id))
      .toEqual(["a", "b", "c"]);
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

describe("updateLocaleCatalog", () => {
  const SAVE: Message = { id: "save", meaning: "", description: "", parts: [text("Save")] };
  const OPEN: Message = { id: "open", meaning: "", description: "", parts: [text("Open")] };
  const CATALOG = writeXliff({
    version: "2.0",
    sourceLocale: "en",
    targetLocale: "fr",
    units: [
      { ...SAVE, target: [text("Enregistrer")] },
      { id: "gone", meaning: "", description: "", parts: [text("Old")], target: [text("Vieux")] },
    ],
  });

  test("keeps the translation of a message the source still has, and drops one it no longer has", () => {
    const update = updateLocaleCatalog(CATALOG, [SAVE]);
    expect(readXliff(update.text).units.map((unit) => [unit.id, unit.target]))
      .toEqual([["save", [text("Enregistrer")]]]);
    expect(update.removed)
      .toEqual(["gone"]);
    expect(update.added)
      .toEqual([]);
  });

  test("adds a new message with no translation, and reports it", () => {
    const update = updateLocaleCatalog(CATALOG, [SAVE, OPEN]);
    const units = readXliff(update.text).units;
    expect(units.map((unit) => unit.id))
      .toEqual(["save", "open"]);
    expect(units[1]!.target)
      .toBeUndefined();
    expect(update.added)
      .toEqual(["open"]);
  });

  test("keeps the version and the locales of the catalog", () => {
    const update = updateLocaleCatalog(CATALOG, [SAVE]);
    const catalog = readXliff(update.text);
    expect(catalog.version)
      .toBe("2.0");
    expect(catalog.sourceLocale)
      .toBe("en");
    expect(catalog.targetLocale)
      .toBe("fr");
  });

  test("keeps a catalog that has no target locale without one", () => {
    const catalog = writeXliff({ version: "1.2", sourceLocale: "en", units: [] });
    const update = updateLocaleCatalog(catalog, [SAVE]);
    expect(readXliff(update.text).targetLocale)
      .toBeUndefined();
  });

  test("reports no additions when the source has no new message", () => {
    const update = updateLocaleCatalog(CATALOG, [{ ...SAVE }]);
    expect(update.added)
      .toEqual([]);
    expect(update.removed)
      .toEqual(["gone"]);
  });
});

describe("updateLocaleCatalogs", () => {
  let root: string;
  const SAVE: Message = { id: "save", meaning: "", description: "", parts: [text("Save")] };
  const OLD = writeXliff({ version: "2.0", sourceLocale: "en", targetLocale: "fr", units: [] });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-catalogs-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("is empty when the app has no i18n folder", () => {
    expect(updateLocaleCatalogs(root, [SAVE], ["fr"]))
      .toEqual([]);
  });

  test("updates each locale catalog, writes it back, and reports what changed", () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), OLD);
    writeFileSync(join(root, "i18n", "messages.de.xlf"), OLD);
    const changes = updateLocaleCatalogs(root, [SAVE], ["fr", "de"]);
    expect(changes.map((change) => change.locale)
      .sort())
      .toEqual(["de", "fr"]);
    expect(changes[0])
      .toEqual({ locale: "de", added: ["save"], removed: [] });
    expect(readXliff(readFileSync(join(root, "i18n", "messages.fr.xlf"), "utf8")).units)
      .toHaveLength(1);
  });

  test("leaves the source catalog and files that are not locale catalogs alone", () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.xlf"), OLD);
    writeFileSync(join(root, "i18n", "notes.txt"), "hello");
    expect(updateLocaleCatalogs(root, [SAVE], ["fr"]))
      .toEqual([]);
    expect(readFileSync(join(root, "i18n", "messages.xlf"), "utf8"))
      .toBe(OLD);
  });

  test("writes nothing when a catalog is already up to date", () => {
    mkdirSync(join(root, "i18n"));
    const current = updateLocaleCatalog(OLD, [SAVE]).text;
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), current);
    expect(updateLocaleCatalogs(root, [SAVE], ["fr"])
      .map((change) => change.locale))
      .toEqual([]);
    expect(readFileSync(join(root, "i18n", "messages.fr.xlf"), "utf8"))
      .toBe(current);
  });
});

const EMPTY_CATALOG = writeXliff({ version: "2.0", sourceLocale: "en", targetLocale: "fr", units: [] });

describe("createMissingLocaleCatalogs", () => {
  let root: string;
  const SAVE: Message = { id: "save", meaning: "", description: "", parts: [text("Save")] };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-create-"));
    mkdirSync(join(root, "i18n"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("creates an untranslated catalog for each configured locale that has none", () => {
    expect(createMissingLocaleCatalogs(root, ["en", "fr"], [SAVE], "2.0", "en"))
      .toEqual(["fr"]);
    const catalog = readXliff(readFileSync(join(root, "i18n", "messages.fr.xlf"), "utf8"));
    expect(catalog.version)
      .toBe("2.0");
    expect(catalog.targetLocale)
      .toBe("fr");
    expect(catalog.units.map((unit) => unit.id))
      .toEqual(["save"]);
    expect(catalog.units[0]!.target)
      .toBeUndefined();
  });

  test("keeps the catalog of a locale that has one, and never creates the source locale's", () => {
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), EMPTY_CATALOG);
    expect(createMissingLocaleCatalogs(root, ["en", "fr"], [SAVE], "2.0", "en"))
      .toEqual([]);
    expect(readFileSync(join(root, "i18n", "messages.fr.xlf"), "utf8"))
      .toBe(EMPTY_CATALOG);
    expect(existsSync(join(root, "i18n", "messages.en.xlf")))
      .toBe(false);
  });

  test("writes the catalog in the version given", () => {
    createMissingLocaleCatalogs(root, ["de"], [SAVE], "1.2", "en");
    expect(readXliff(readFileSync(join(root, "i18n", "messages.de.xlf"), "utf8")).version)
      .toBe("1.2");
  });
});

describe("unconfiguredLocaleCatalogs", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-unconfigured-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("is empty when the app has no i18n folder", () => {
    expect(unconfiguredLocaleCatalogs(root, ["en"]))
      .toEqual([]);
  });

  test("lists the locales of catalog files that are not configured, and no other file", () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), EMPTY_CATALOG);
    writeFileSync(join(root, "i18n", "messages.de.xlf"), EMPTY_CATALOG);
    writeFileSync(join(root, "i18n", "messages.xlf"), EMPTY_CATALOG);
    writeFileSync(join(root, "i18n", "notes.txt"), "hello");
    expect(unconfiguredLocaleCatalogs(root, ["en", "fr"]))
      .toEqual(["de"]);
  });
});
