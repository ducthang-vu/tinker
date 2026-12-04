import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { build, createServer, preview } from "vite";
import { buildApp, extractApp, previewApp, serveApp } from "./vite-commands.ts";

vi.mock("vite", () => ({
  build: vi.fn(async () => undefined),
  createServer: vi.fn(),
  preview: vi.fn(),
}));

describe("serveApp", () => {
  let server: { listen: ReturnType<typeof vi.fn>; printUrls: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.clearAllMocks();
    server = { listen: vi.fn(async () => undefined), printUrls: vi.fn() };
    vi.mocked(createServer)
      .mockResolvedValue(server as never);
  });

  test("serves the app in its root on the default port and base, listens, and prints the URLs", async () => {
    await serveApp("/app");

    expect(createServer)
      .toHaveBeenCalledWith({ root: "/app", base: undefined, server: { port: undefined } });
    expect(server.listen)
      .toHaveBeenCalled();
    expect(server.printUrls)
      .toHaveBeenCalled();
  });

  test("serves on the given port", async () => {
    await serveApp("/app", { port: 5000 });

    expect(createServer)
      .toHaveBeenCalledWith({ root: "/app", base: undefined, server: { port: 5000 } });
  });

  test("serves under the given base", async () => {
    await serveApp("/app", { base: "/tinker/" });

    expect(createServer)
      .toHaveBeenCalledWith({ root: "/app", base: "/tinker/", server: { port: undefined } });
  });
});

describe("buildApp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("builds the app in its root, at the default base", async () => {
    await buildApp("/app");

    expect(build)
      .toHaveBeenCalledWith({ root: "/app", base: undefined });
  });

  test("builds the app under the given base", async () => {
    await buildApp("/app", { base: "/tinker/" });

    expect(build)
      .toHaveBeenCalledWith({ root: "/app", base: "/tinker/" });
  });
});

describe("buildApp with i18n settings", () => {
  const I18N = {
    prefix: "app",
    i18n: { sourceLocale: "en", locales: { en: { path: "" }, fr: { path: "fr" } } },
  };
  let root: string;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    root = mkdtempSync(join(tmpdir(), "tinker-build-"));
    writeFileSync(join(root, "tinker.json"), JSON.stringify(I18N));
    warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    warn.mockRestore();
  });

  test("builds one app per locale, each under its base and into its output folder", async () => {
    await buildApp(root, { base: "/tinker/" });

    expect(build)
      .toHaveBeenCalledTimes(2);
    expect(build)
      .toHaveBeenNthCalledWith(1, {
        root,
        base: "/tinker/",
        build: { outDir: "dist", emptyOutDir: false },
        define: { __TINKER_LOCALE__: "\"en\"" },
      });
    expect(build)
      .toHaveBeenNthCalledWith(2, {
        root,
        base: "/tinker/fr/",
        build: { outDir: "dist/fr", emptyOutDir: false },
        define: { __TINKER_LOCALE__: "\"fr\"" },
      });
  });

  test("serves an app with i18n settings with its source locale", async () => {
    await serveApp(root);

    expect(createServer)
      .toHaveBeenCalledWith({
        root,
        base: undefined,
        server: { port: undefined },
        define: { __TINKER_LOCALE__: "\"en\"" },
      });
  });

  test("warns that the catalog of a locale other than the source locale is missing", async () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    await buildApp(root);
    expect(warn)
      .toHaveBeenCalledWith("i18n/messages.fr.xlf is missing, so the \"fr\" build uses the source text");
    expect(warn)
      .toHaveBeenCalledTimes(1);
  });

  test("does not warn for a locale whose catalog is there, or for the source locale", async () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), "<xliff/>");
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    await buildApp(root);
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test("builds only the locale given", async () => {
    await buildApp(root, { locale: "fr" });

    expect(build)
      .toHaveBeenCalledTimes(1);
    expect(build)
      .toHaveBeenCalledWith({
        root,
        base: "/fr/",
        build: { outDir: "dist/fr", emptyOutDir: false },
        define: { __TINKER_LOCALE__: "\"fr\"" },
      });
  });

  test("keeps the output of the other locales when one is built", async () => {
    mkdirSync(join(root, "dist", "fr"), { recursive: true });
    writeFileSync(join(root, "dist", "fr", "index.html"), "old");
    mkdirSync(join(root, "dist", "assets"), { recursive: true });
    writeFileSync(join(root, "dist", "index.html"), "old");

    await buildApp(root, { locale: "en" });

    expect(existsSync(join(root, "dist", "fr", "index.html")))
      .toBe(true);
    expect(existsSync(join(root, "dist", "index.html")))
      .toBe(false);
    expect(existsSync(join(root, "dist", "assets")))
      .toBe(false);
  });

  test("clears only the folder of a locale that is built", async () => {
    mkdirSync(join(root, "dist", "fr"), { recursive: true });
    writeFileSync(join(root, "dist", "fr", "index.html"), "old");
    writeFileSync(join(root, "dist", "keep.txt"), "kept");

    await buildApp(root, { locale: "fr" });

    expect(existsSync(join(root, "dist", "fr")))
      .toBe(false);
    expect(existsSync(join(root, "dist", "keep.txt")))
      .toBe(true);
  });

  test("clears the output of a locale whose folder is not there yet", async () => {
    await buildApp(root);

    expect(build)
      .toHaveBeenCalledTimes(2);
  });

  test("refuses --locale for a locale that is not configured", async () => {
    await expect(buildApp(root, { locale: "de" }))
      .rejects.toThrow("\"de\" is not one of \"i18n.locales\"");
    expect(build).not.toHaveBeenCalled();
  });

  test("refuses --locale for an app with no i18n settings", async () => {
    const plain = mkdtempSync(join(tmpdir(), "tinker-plain-"));
    try {
      await expect(buildApp(plain, { locale: "fr" }))
        .rejects.toThrow("--locale needs i18n settings in tinker.json");
      expect(build).not.toHaveBeenCalled();
    } finally {
      rmSync(plain, { recursive: true, force: true });
    }
  });
});

describe("previewApp", () => {
  let root: string;
  let server: { printUrls: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.clearAllMocks();
    root = mkdtempSync(join(tmpdir(), "tinker-preview-"));
    server = { printUrls: vi.fn() };
    vi.mocked(preview)
      .mockResolvedValue(server as never);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  test("refuses when the app has no dist folder, and starts nothing", async () => {
    await expect(previewApp(root)).rejects.toThrow("run tinker build first");
    expect(preview).not.toHaveBeenCalled();
  });

  test("serves the built app on the given port and base, and prints the URLs", async () => {
    mkdirSync(join(root, "dist"));

    await previewApp(root, { port: 4173, base: "/app/" });

    expect(preview)
      .toHaveBeenCalledWith({ root, base: "/app/", preview: { port: 4173 } });
    expect(server.printUrls)
      .toHaveBeenCalled();
  });
});

describe("extractApp", () => {
  let root: string;

  beforeEach(() => {
    vi.clearAllMocks();
    root = mkdtempSync(join(tmpdir(), "tinker-extract-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    delete process.env.TINKER_I18N_EXTRACT;
  });

  test("refuses an app with no i18n settings, for its source locale", async () => {
    await expect(extractApp(root, "2.0"))
      .rejects.toThrow("extract-i18n needs i18n settings in tinker.json, for the source locale");
    expect(build).not.toHaveBeenCalled();
  });

  test("runs one build that writes nothing, with the extraction settings in the environment", async () => {
    writeFileSync(join(root, "tinker.json"), JSON.stringify({
      prefix: "app",
      i18n: { sourceLocale: "en", locales: { en: { path: "" } } },
    }));
    let seen: string | undefined;
    vi.mocked(build)
      .mockImplementationOnce((async () => {
        seen = process.env.TINKER_I18N_EXTRACT;
      }) as never);
    await extractApp(root, "1.2");
    expect(build)
      .toHaveBeenCalledTimes(1);
    expect(build)
      .toHaveBeenCalledWith({ root, build: { write: false } });
    expect(JSON.parse(seen!))
      .toEqual({ version: "1.2", sourceLocale: "en" });
    expect(process.env.TINKER_I18N_EXTRACT)
      .toBeUndefined();
  });

  test("clears the extraction settings even when the build fails", async () => {
    writeFileSync(join(root, "tinker.json"), JSON.stringify({
      prefix: "app",
      i18n: { sourceLocale: "en", locales: { en: { path: "" } } },
    }));
    vi.mocked(build)
      .mockRejectedValueOnce(new Error("broken template"));
    await expect(extractApp(root, "2.0")).rejects.toThrow("broken template");
    expect(process.env.TINKER_I18N_EXTRACT)
      .toBeUndefined();
  });
});
