import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { catalogDrift } from "./i18n-check.ts";

describe("catalogDrift", () => {
  let root: string;
  let i18n: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-drift-"));
    i18n = join(root, "i18n");
    mkdirSync(i18n);
    writeFileSync(join(i18n, "messages.xlf"), "source");
    writeFileSync(join(i18n, "messages.fr.xlf"), "french");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("no drift when extraction writes the catalogs as they are", async () => {
    expect(await catalogDrift(root, async () => undefined))
      .toEqual([]);
  });

  test("a catalog that extraction would change is reported, and put back", async () => {
    const drift = await catalogDrift(root, async () => {
      writeFileSync(join(i18n, "messages.xlf"), "changed");
    });
    expect(drift)
      .toEqual(["messages.xlf"]);
    expect(readFileSync(join(i18n, "messages.xlf"), "utf8"))
      .toBe("source");
  });

  test("a catalog that extraction would create is reported, and removed again", async () => {
    const drift = await catalogDrift(root, async () => {
      writeFileSync(join(i18n, "messages.it.xlf"), "new");
    });
    expect(drift)
      .toEqual(["messages.it.xlf"]);
    expect(existsSync(join(i18n, "messages.it.xlf")))
      .toBe(false);
  });

  test("a catalog that extraction would remove is reported, and restored", async () => {
    const drift = await catalogDrift(root, async () => {
      rmSync(join(i18n, "messages.fr.xlf"));
    });
    expect(drift)
      .toEqual(["messages.fr.xlf"]);
    expect(readFileSync(join(i18n, "messages.fr.xlf"), "utf8"))
      .toBe("french");
  });

  test("a folder that extraction creates is removed again, and its files are reported", async () => {
    rmSync(i18n, { recursive: true });
    const drift = await catalogDrift(root, async () => {
      mkdirSync(i18n);
      writeFileSync(join(i18n, "messages.xlf"), "source");
    });
    expect(drift)
      .toEqual(["messages.xlf"]);
    expect(existsSync(i18n))
      .toBe(false);
  });

  test("when extraction fails, the catalogs are put back and the failure is thrown", async () => {
    await expect(catalogDrift(root, async () => {
      writeFileSync(join(i18n, "messages.xlf"), "changed");
      throw new Error("extraction failed");
    })).rejects.toThrow("extraction failed");
    expect(readFileSync(join(i18n, "messages.xlf"), "utf8"))
      .toBe("source");
  });
});
