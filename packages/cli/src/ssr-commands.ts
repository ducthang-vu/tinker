// The server build of an app (`tinker build --ssr`) and its preview (`tinker preview --ssr`).
//
// The client is built as `tinker build` builds it, into `dist/`, so a static host keeps serving it
// as it is. The server build goes to `dist-server/`, never into `dist/`:
//
//   dist-server/main.server.js         the root locale's bundle, from src/main.server.ts
//   dist-server/<path>/main.server.js  each other locale's bundle, translated as its client is
//   dist-server/server.js              the app's server, from src/server.ts
//   dist-server/tinker-server.json     the manifest that @tinker/ssr's requestHandler reads
//
// Each bundle holds its dependencies, so a host needs only `dist/` and `dist-server/`, and runs
// `node dist-server/server.js`.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, type InlineConfig, type Plugin } from "vite";

/** The folder of the server build, next to the client's `dist/`. */
export const SERVER_DIR = "dist-server";

/**
 * The manifest's file name: the `MANIFEST_FILE` of @tinker/ssr. The CLI writes it without
 * importing the server package, so a test checks that the two names agree.
 */
export const MANIFEST_FILE = "tinker-server.json";

/** The app's server entry, which renders a request: the source of each locale's bundle. */
const ENTRY_SOURCE = "src/main.server.ts";

/** The app's server, which hands requests to the handler. */
const SERVER_SOURCE = "src/server.ts";

/** One server bundle to write: its locale's URL segment, base, and build globals. */
export interface ServerBuild {
  /** The locale's URL segment; empty for the root, or for an app without i18n. */
  readonly path: string;
  readonly base: string;
  readonly define: Readonly<Record<string, string>>;
}

/** What `buildServer` builds. */
export interface ServerBuildOptions {
  /** The folder the app is served under, starting and ending with `/`. */
  readonly base: string;
  /** The bundles to write now. */
  readonly builds: readonly ServerBuild[];
  /** Every locale's URL segment, for the manifest, including those not built now. */
  readonly paths: readonly string[];
  /** The plugins every build of the app takes. */
  readonly plugins: readonly Plugin[];
}

/**
 * Requires the two server sources of the app, so `--ssr` fails before anything is written.
 *
 * @param root The folder of the app.
 * @throws If `src/main.server.ts` or `src/server.ts` is missing.
 */
export function requireServerSources(root: string): void {
  for (const source of [ENTRY_SOURCE, SERVER_SOURCE]) {
    if (!existsSync(join(root, source))) {
      throw new Error(`${source} is missing: tinker build --ssr builds the app's server from it`);
    }
  }
}

/**
 * Builds the server of the app in `root` into `dist-server/`: one bundle per locale in
 * `options.builds`, the server, and the manifest. When every locale is built, the folder is
 * cleared first; otherwise the bundles of the other locales are kept.
 *
 * @param root The folder of the app.
 * @param options The base, the bundles, every locale's path, and the plugins.
 */
export async function buildServer(root: string, options: ServerBuildOptions): Promise<void> {
  const folder = join(root, SERVER_DIR);
  if (options.builds.length === options.paths.length) {
    rmSync(folder, { recursive: true, force: true });
  }
  for (const entry of options.builds) {
    await build(serverConfig(root, entry.base, ENTRY_SOURCE, join(SERVER_DIR, entry.path), {
      define: { ...entry.define },
      plugins: [...options.plugins],
    }));
  }
  await build(serverConfig(root, options.base, SERVER_SOURCE, SERVER_DIR, {
    plugins: [...options.plugins],
  }));
  const manifest = {
    client: "../dist",
    base: options.base,
    locales: options.paths.map((path) => ({ path, entry: entryOf(path) })),
  };
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, MANIFEST_FILE), `${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * The bundle of a locale, relative to the server folder.
 *
 * @param path The locale's URL segment.
 * @returns `main.server.js`, under the segment's folder for a locale other than the root.
 */
function entryOf(path: string): string {
  return path === "" ? "main.server.js" : `${path}/main.server.js`;
}

/**
 * The Vite config of one server bundle: `source` built for Node into `outDir`, with every
 * dependency inside it, and nothing else in the folder touched.
 *
 * @param root The folder of the app.
 * @param base The folder the bundle's pages are served under.
 * @param source The entry, relative to the app.
 * @param outDir The output folder, relative to the app.
 * @param extra The rest of the config: the plugins, and the locale's globals.
 * @returns The config.
 */
function serverConfig(
  root: string,
  base: string,
  source: string,
  outDir: string,
  extra: InlineConfig,
): InlineConfig {
  return {
    root,
    base,
    ...extra,
    build: { ssr: source, outDir, emptyOutDir: false, copyPublicDir: false },
    ssr: { noExternal: true, target: "node" },
  };
}

/**
 * Runs the app's built server in `root` until it stops. `port` becomes its `PORT` variable.
 *
 * @param root The folder of the app.
 * @param port The port, or undefined for the server's own default.
 * @returns When the server stops.
 * @throws If the app has no server build, or the server exits with a failure.
 */
export async function previewServer(root: string, port: number | undefined): Promise<void> {
  const server = join(root, SERVER_DIR, "server.js");
  if (!existsSync(server)) {
    throw new Error(`${join(root, SERVER_DIR, "server.js")} is missing: run tinker build --ssr first`);
  }
  const env = port === undefined ? process.env : { ...process.env, PORT: String(port) };
  const child = spawn(process.execPath, [server], { cwd: root, stdio: "inherit", env });
  const code = await new Promise<number | null>((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", resolve);
  });
  if (code !== 0) {
    throw new Error(`The server exited with code ${code}`);
  }
}
