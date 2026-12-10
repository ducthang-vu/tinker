import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { build } from "vite";
import { MANIFEST_FILE as SSR_MANIFEST_FILE } from "@tinker/ssr";
import { MANIFEST_FILE, previewServer, requireServerSources, SERVER_DIR } from "./ssr-commands.ts";
import { buildApp, previewApp } from "./vite-commands.ts";

vi.mock("vite", () => ({
  build: vi.fn(async () => undefined),
  createServer: vi.fn(),
  preview: vi.fn(),
}));

/** The plugin every build of the app takes. */
const COMPILER_CHECK = expect.objectContaining({ name: "tinker-require-compiler" });

/** The globals of a build of `locale`, for an app built for en and fr. */
function globals(locale: string): Record<string, string> {
  return {
    __TINKER_LOCALE__: JSON.stringify(locale),
    __TINKER_LOCALES__: JSON.stringify([{ id: "en", path: "" }, { id: "fr", path: "fr" }]),
  };
}

/** The config of one server bundle, as `buildServer` gives it to Vite. */
function serverBuild(root: string, base: string, source: string, outDir: string, define?: object) {
  return {
    root,
    base,
    ...define === undefined ? {} : { define },
    plugins: [COMPILER_CHECK],
    build: { ssr: source, outDir, emptyOutDir: false, copyPublicDir: false },
    ssr: { noExternal: true, target: "node" },
  };
}

/** The manifest the server build wrote into `root`. */
function manifestOf(root: string): unknown {
  return JSON.parse(readFileSync(join(root, SERVER_DIR, MANIFEST_FILE), "utf8"));
}

/** Writes the two server sources of an app into `root`. */
function writeSources(root: string): void {
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(join(root, "src", "main.server.ts"), "");
  writeFileSync(join(root, "src", "server.ts"), "");
}

let root: string;

beforeEach(() => {
  vi.clearAllMocks();
  root = mkdtempSync(join(tmpdir(), "tinker-ssr-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

test("the manifest has the name @tinker/ssr reads", () => {
  expect(MANIFEST_FILE)
    .toBe(SSR_MANIFEST_FILE);
});

describe("requireServerSources", () => {
  test("refuses an app without src/main.server.ts", () => {
    expect(() => requireServerSources(root))
      .toThrow("src/main.server.ts is missing: tinker build --ssr builds the app's server from it");
  });

  test("refuses an app without src/server.ts", () => {
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src", "main.server.ts"), "");

    expect(() => requireServerSources(root))
      .toThrow("src/server.ts is missing");
  });

  test("accepts an app with both", () => {
    writeSources(root);

    expect(() => requireServerSources(root)).not.toThrow();
  });
});

describe("buildApp with --ssr", () => {
  test("fails before building anything when a server source is missing", async () => {
    await expect(buildApp(root, { ssr: true })).rejects.toThrow("src/main.server.ts is missing");
    expect(build).not.toHaveBeenCalled();
  });

  test("builds the client, then the server entry and the server into dist-server", async () => {
    writeSources(root);
    mkdirSync(join(root, SERVER_DIR, "old"), { recursive: true });

    await buildApp(root, { ssr: true });

    expect(build)
      .toHaveBeenCalledTimes(3);
    expect(build)
      .toHaveBeenNthCalledWith(2, serverBuild(root, "/", "src/main.server.ts", SERVER_DIR, {}));
    expect(build)
      .toHaveBeenNthCalledWith(3, serverBuild(root, "/", "src/server.ts", SERVER_DIR));
    expect(existsSync(join(root, SERVER_DIR, "old")))
      .toBe(false);
    expect(manifestOf(root))
      .toEqual({ client: "../dist", base: "/", locales: [{ path: "", entry: "main.server.js" }] });
  });

  test("writes the base into the manifest", async () => {
    writeSources(root);

    await buildApp(root, { ssr: true, base: "/tinker/" });

    expect(manifestOf(root))
      .toMatchObject({ base: "/tinker/" });
  });

  describe("with i18n settings", () => {
    beforeEach(() => {
      writeSources(root);
      writeFileSync(join(root, "tinker.json"), JSON.stringify({
        i18n: { sourceLocale: "en", locales: { en: { path: "" }, fr: { path: "fr" } } },
      }));
      mkdirSync(join(root, "i18n"));
      writeFileSync(join(root, "i18n", "messages.fr.xlf"), "<xliff/>");
    });

    test("builds one server entry per locale, translated as its client, and the server once", async () => {
      await buildApp(root, { ssr: true, base: "/tinker/" });

      expect(build)
        .toHaveBeenCalledTimes(5);
      expect(build)
        .toHaveBeenNthCalledWith(3, serverBuild(root, "/tinker/", "src/main.server.ts", SERVER_DIR, globals("en")));
      expect(build)
        .toHaveBeenNthCalledWith(4, serverBuild(root, "/tinker/fr/", "src/main.server.ts", join(SERVER_DIR, "fr"), globals("fr")));
      expect(build)
        .toHaveBeenNthCalledWith(5, serverBuild(root, "/tinker/", "src/server.ts", SERVER_DIR));
      expect(manifestOf(root))
        .toEqual({
          client: "../dist",
          base: "/tinker/",
          locales: [{ path: "", entry: "main.server.js" }, { path: "fr", entry: "fr/main.server.js" }],
        });
    });

    test("building one locale keeps the other locales' bundles, and lists every locale", async () => {
      mkdirSync(join(root, SERVER_DIR));
      writeFileSync(join(root, SERVER_DIR, "main.server.js"), "");

      await buildApp(root, { ssr: true, locale: "fr" });

      expect(build)
        .toHaveBeenCalledTimes(3);
      expect(existsSync(join(root, SERVER_DIR, "main.server.js")))
        .toBe(true);
      expect(manifestOf(root))
        .toMatchObject({ locales: [{ path: "" }, { path: "fr" }] });
    });
  });
});

describe("previewApp with --ssr", () => {
  /** Writes a built server that runs `code`. */
  function writeServer(code: string): void {
    mkdirSync(join(root, SERVER_DIR));
    writeFileSync(join(root, SERVER_DIR, "server.js"), code);
  }

  test("refuses when there is no server build", async () => {
    await expect(previewApp(root, { ssr: true })).rejects.toThrow("run tinker build --ssr first");
  });

  test("runs the built server with the port as PORT, until it stops", async () => {
    writeServer(`require("node:fs").writeFileSync("port.txt", String(process.env.PORT));`);

    await previewServer(root, 4321);

    expect(readFileSync(join(root, "port.txt"), "utf8"))
      .toBe("4321");
  });

  test("leaves PORT to the environment when no port is given", async () => {
    vi.stubEnv("PORT", "5555");
    writeServer(`require("node:fs").writeFileSync("port.txt", String(process.env.PORT));`);

    await previewApp(root, { ssr: true });
    vi.unstubAllEnvs();

    expect(readFileSync(join(root, "port.txt"), "utf8"))
      .toBe("5555");
  });

  test("fails when the server exits with a failure", async () => {
    writeServer("process.exit(3);");

    await expect(previewServer(root, undefined)).rejects.toThrow("The server exited with code 3");
  });
});
