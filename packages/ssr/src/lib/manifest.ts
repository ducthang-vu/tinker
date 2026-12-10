// The server build's manifest: what `tinker build --ssr` writes next to the server bundles, and
// what `requestHandler` reads at start. It holds what the handler would otherwise read from the
// app's config: where the client build is, the folder the app is served under, and the server
// bundle of each locale, so the host needs nothing but the build.

import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The name of the manifest file, in the server build's folder. */
export const MANIFEST_FILE = "tinker-server.json";

/** One locale of the server build: where its pages are served, and its server bundle. */
export interface ServerLocale {
  /**
   * The locale's URL segment under the base, as in tinker.json: `""` for the root locale, `"it"`
   * for `/it/`. Its page is the client build's `<path>/index.html`.
   */
  readonly path: string;
  /** Its server bundle, relative to the server build's folder, such as `it/main.server.js`. */
  readonly entry: string;
}

/** The server build's manifest. */
export interface ServerManifest {
  /** The client build's folder, relative to the server build's folder, such as `../dist`. */
  readonly client: string;
  /** The folder the app is served under: it starts and ends with `/`. */
  readonly base: string;
  /** The locales: one, with the path `""`, for an app without i18n settings. */
  readonly locales: readonly ServerLocale[];
}

/**
 * The manifest of the server build in `root`.
 *
 * @param root The server build's folder.
 * @returns The manifest.
 * @throws An Error when the file is missing or is not JSON, as when the app was not built with
 *   `tinker build --ssr`.
 */
export function readManifest(root: string): ServerManifest {
  const file = join(root, MANIFEST_FILE);
  try {
    return JSON.parse(readFileSync(file, "utf8")) as ServerManifest;
  } catch (cause) {
    throw new Error(`${file} cannot be read: build the app with tinker build --ssr`, { cause });
  }
}
