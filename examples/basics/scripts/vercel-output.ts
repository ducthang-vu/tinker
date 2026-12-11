// Lays out the server build for Vercel, in its Build Output API (version 3), so `vercel deploy
// --prebuilt` uploads it as it is: Vercel builds nothing.
//
//   .vercel/output/config.json            the routes: a static file if one matches, else the
//                                         function
//   .vercel/output/static/                the client build's files, without its pages
//   .vercel/output/functions/index.func/  one Node function: dist/ and dist-server/, with
//                                         dist-server/server.js as its handler
//
// The pages (index.html of each locale) are left out of static/, so every page is rendered by the
// function, not sent as the client's empty shell. Run it after `tinker build --ssr`:
//
//   node scripts/vercel-output.ts

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

/** The Node version of the function, as Vercel names it. */
const RUNTIME = "nodejs22.x";

/**
 * Writes `.vercel/output` in `root` from its `dist/` and `dist-server/`, replacing any earlier one.
 *
 * @param root The folder of the app, built with `tinker build --ssr`.
 */
export function writeVercelOutput(root: string): void {
  const output = join(root, ".vercel", "output");
  const fn = join(output, "functions", "index.func");
  rmSync(output, { recursive: true, force: true });
  mkdirSync(fn, { recursive: true });
  cpSync(join(root, "dist"), join(output, "static"), {
    recursive: true,
    filter: (source) => basename(source) !== "index.html",
  });
  cpSync(join(root, "dist"), join(fn, "dist"), { recursive: true });
  cpSync(join(root, "dist-server"), join(fn, "dist-server"), { recursive: true });
  // The bundles are ES modules.
  writeJson(join(fn, "package.json"), { type: "module" });
  writeJson(join(fn, ".vc-config.json"), {
    runtime: RUNTIME,
    handler: "dist-server/server.js",
    launcherType: "Nodejs",
    shouldAddHelpers: false,
  });
  writeJson(join(output, "config.json"), {
    version: 3,
    routes: [{ handle: "filesystem" }, { src: "/(.*)", dest: "/index" }],
  });
}

/**
 * Writes `value` as formatted JSON.
 *
 * @param file The file.
 * @param value The value.
 */
function writeJson(file: string, value: unknown): void {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

if (process.argv[1] === import.meta.filename) {
  writeVercelOutput(process.cwd());
}
