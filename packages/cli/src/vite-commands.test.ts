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
      .toHaveBeenCalledWith({ root: "/app", base: undefined, server: { port: undefined }, plugins: [expect.objectContaining({ name: "tinker-require-compiler" })] });
    expect(server.listen)
      .toHaveBeenCalled();
    expect(server.printUrls)
      .toHaveBeenCalled();
  });

  test("serves on the given port", async () => {
    await serveApp("/app", { port: 5000 });

    expect(createServer)
      .toHaveBeenCalledWith({ root: "/app", base: undefined, server: { port: 5000 }, plugins: [expect.objectContaining({ name: "tinker-require-compiler" })] });
  });

  test("serves under the given base", async () => {
    await serveApp("/app", { base: "/tinker/" });

    expect(createServer)
      .toHaveBeenCalledWith({ root: "/app", base: "/tinker/", server: { port: undefined }, plugins: [expect.objectContaining({ name: "tinker-require-compiler" })] });
  });
});

describe("buildApp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("builds the app in its root, at the default base", async () => {
    await buildApp("/app");

    expect(build)
      .toHaveBeenCalledWith({ root: "/app", base: undefined, build: { outDir: "dist" }, plugins: [expect.objectContaining({ name: "tinker-require-compiler" })] });
  });

  test("builds the app under the given base", async () => {
    await buildApp("/app", { base: "/tinker/" });

    expect(build)
      .toHaveBeenCalledWith({ root: "/app", base: "/tinker/", build: { outDir: "dist" }, plugins: [expect.objectContaining({ name: "tinker-require-compiler" })] });
  });
});

describe("buildApp with i18n settings", () => {
  const I18N = {
    prefix: "app",
    i18n: { sourceLocale: "en", locales: { en: { path: "" }, fr: { path: "fr" } } },
  };
  let root: string;

  beforeEach(() => {
    vi.clearAllMocks();
    root = mkdtempSync(join(tmpdir(), "tinker-build-"));
    writeFileSync(join(root, "tinker.json"), JSON.stringify(I18N));
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), "<xliff/>");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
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
        define: { __TINKER_LOCALE__: "\"en\"", __TINKER_LOCALES__: JSON.stringify([{ id: "en", path: "" }, { id: "fr", path: "fr" }]) },
        plugins: [expect.objectContaining({ name: "tinker-require-compiler" }), expect.objectContaining({ name: "tinker-html-lang" })],
      });
    expect(build)
      .toHaveBeenNthCalledWith(2, {
        root,
        base: "/tinker/fr/",
        build: { outDir: "dist/fr", emptyOutDir: false },
        define: { __TINKER_LOCALE__: "\"fr\"", __TINKER_LOCALES__: JSON.stringify([{ id: "en", path: "" }, { id: "fr", path: "fr" }]) },
        plugins: [expect.objectContaining({ name: "tinker-require-compiler" }), expect.objectContaining({ name: "tinker-html-lang" })],
      });
  });

  test("a build fails, naming the app's vite.config.ts, when its config has no Tinker compiler", async () => {
    await buildApp(root);
    const plugin = vi.mocked(build).mock.calls[0]![0]!.plugins![0]! as unknown as {
      configResolved: (config: { plugins: { name: string }[] }) => void;
    };
    expect(() => plugin.configResolved({ plugins: [{ name: "vite:other" }] }))
      .toThrow(`${join(root, "vite.config.ts")} has no Tinker compiler`);
    expect(() => plugin.configResolved({ plugins: [{ name: "tinker:compile-templates" }] }))
      .not.toThrow();
  });

  test("a locale's build writes its locale as the lang of its page", async () => {
    await buildApp(root);
    const options = vi.mocked(build).mock.calls[1]![0] as unknown as {
      plugins: { transformIndexHtml: (html: string) => string }[];
    };
    expect(options.plugins[1]!.transformIndexHtml("<html lang=\"en\">\n<head>"))
      .toBe("<html lang=\"fr\">\n<head>");
  });

  test("each page links to the page of every locale, and the source locale is the x-default", async () => {
    // Only the French build is made, but its page still links to the English page, and back.
    await buildApp(root, { base: "/tinker/", locale: "fr" });
    const options = vi.mocked(build).mock.calls[0]![0] as unknown as {
      plugins: { transformIndexHtml: (html: string) => string }[];
    };
    const html = options.plugins[1]!.transformIndexHtml("<html lang=\"en\">\n<head>\n</head>");
    expect(html)
      .toBe([
        "<html lang=\"fr\">",
        "<head>",
        "<link rel=\"alternate\" hreflang=\"en\" href=\"/tinker/\">",
        "<link rel=\"alternate\" hreflang=\"fr\" href=\"/tinker/fr/\">",
        "<link rel=\"alternate\" hreflang=\"x-default\" href=\"/tinker/\">",
        "</head>",
      ].join("\n"));
  });

  test("serves an app with i18n settings with its source locale, substituted in its modules", async () => {
    await serveApp(root);

    expect(createServer)
      .toHaveBeenCalledWith({
        root,
        base: undefined,
        plugins: [
          expect.objectContaining({ name: "tinker-require-compiler" }),
          expect.objectContaining({ name: "tinker-dev-globals" }),
        ],
        server: { port: undefined },
      });
    const plugin = vi.mocked(createServer).mock.calls[0]![0]!.plugins![1]! as unknown as {
      transform: (code: string, id: string) => { code: string } | null;
    };
    expect(plugin.transform("const l = typeof __TINKER_LOCALE__ + __TINKER_LOCALES__;", "/app/src/a.ts")!.code)
      .toBe(`const l = typeof "en" + ${JSON.stringify([{ id: "en", path: "" }, { id: "fr", path: "fr" }])};`);
    expect(plugin.transform("const a = 1;", "/app/src/a.ts"))
      .toBeNull();
    expect(plugin.transform("__TINKER_LOCALE__", "/app/node_modules/x/a.js"))
      .toBeNull();
    expect(plugin.transform("__TINKER_LOCALE__", "/app/src/style.css"))
      .toBeNull();
    expect(plugin.transform("__TINKER_LOCALE__", "/app/src/a.ts?import"))
      .not.toBeNull();
  });

  test("fails the build when the catalog of a locale other than the source locale is missing, before writing anything", async () => {
    rmSync(join(root, "i18n", "messages.fr.xlf"));
    mkdirSync(join(root, "dist"));
    writeFileSync(join(root, "dist", "keep.txt"), "kept");

    await expect(buildApp(root))
      .rejects.toThrow("i18n/messages.fr.xlf is missing: run tinker extract-i18n to create it");
    expect(build)
      .not.toHaveBeenCalled();
    expect(existsSync(join(root, "dist", "keep.txt")))
      .toBe(true);
  });

  test("does not need a catalog for the source locale", async () => {
    rmSync(join(root, "i18n", "messages.fr.xlf"));

    await buildApp(root, { locale: "en" });

    expect(build)
      .toHaveBeenCalledTimes(1);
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
        define: { __TINKER_LOCALE__: "\"fr\"", __TINKER_LOCALES__: JSON.stringify([{ id: "en", path: "" }, { id: "fr", path: "fr" }]) },
        plugins: [expect.objectContaining({ name: "tinker-require-compiler" }), expect.objectContaining({ name: "tinker-html-lang" })],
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
      .toHaveBeenCalledWith({ root, base: "/app/", build: { outDir: "dist" }, preview: { port: 4173 }, plugins: [] });
    expect(server.printUrls)
      .toHaveBeenCalled();
  });

  describe("with i18n settings", () => {
    /** Starts the preview of an app with an Italian build, and returns its middleware. */
    async function middlewareOf(
      base?: string,
    ): Promise<(req: { url?: string }, res: unknown, next: () => void) => void> {
      writeFileSync(join(root, "tinker.json"), JSON.stringify({
        i18n: { sourceLocale: "en", locales: { en: { path: "" }, it: { path: "it" } } },
      }));
      mkdirSync(join(root, "dist", "it"), { recursive: true });
      writeFileSync(join(root, "dist", "it", "index.html"), "it");
      await previewApp(root, { base });
      const plugin = vi.mocked(preview).mock.calls[0]![0]!.plugins![0]! as unknown as {
        configurePreviewServer: (server: { middlewares: { use: (fn: unknown) => void } }) => void;
      };
      let middleware: unknown;
      plugin.configurePreviewServer({
        middlewares: {
          use: (fn) => {
            middleware = fn;
          },
        },
      });
      return middleware as (req: { url?: string }, res: unknown, next: () => void) => void;
    }

    test("a path under a locale that is not a file is served that locale's page, with the URL kept", async () => {
      const middleware = await middlewareOf("/");
      const req: { url?: string } = { url: "/it/nonexistente" };
      const next = vi.fn();
      middleware(req, undefined, next);
      expect(req.url)
        .toBe("/it/");
      expect(next)
        .toHaveBeenCalled();
    });

    test("a file, an asset and a root path are passed on unchanged", async () => {
      const middleware = await middlewareOf("/");
      writeFileSync(join(root, "dist", "it", "real.txt"), "x");
      for (const url of ["/it/real.txt", "/it/app.js", "/guides", "/it"]) {
        const req: { url?: string } = { url };
        const next = vi.fn();
        middleware(req, undefined, next);
        expect(req.url)
          .toBe(url);
        expect(next)
          .toHaveBeenCalled();
      }
    });

    test("with no base given, the locales are served under the root", async () => {
      const middleware = await middlewareOf();
      const req: { url?: string } = { url: "/it/missing" };
      middleware(req, undefined, vi.fn());
      expect(req.url)
        .toBe("/it/");
    });

    test("under a base, the locale's paths are under the base too", async () => {
      const middleware = await middlewareOf("/tinker/");
      const req: { url?: string } = { url: "/tinker/it/missing" };
      const next = vi.fn();
      middleware(req, undefined, next);
      expect(req.url)
        .toBe("/tinker/it/");
    });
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
      .toHaveBeenCalledWith({ root, build: { write: false }, plugins: [expect.objectContaining({ name: "tinker-require-compiler" })] });
    expect(JSON.parse(seen!))
      .toEqual({ version: "1.2", sourceLocale: "en", locales: ["en"] });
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
