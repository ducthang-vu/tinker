#!/usr/bin/env node
// Runs a benchmark written in TypeScript: loads it through Vite, which compiles the TypeScript, so
// the benchmark uses the same sources as the tests. Its arguments are the benchmark's own.
//
//   node packages/functional/bench/run.mjs [file.bench.ts] [--runs n]
//
// The file defaults to the queue benchmark (queue.bench.ts, next to this script).

import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const REPO = fileURLToPath(new URL("../../..", import.meta.url));
const file = process.argv.slice(2)
  .find((arg) => arg.endsWith(".ts"))
  ?? "packages/functional/bench/queue.bench.ts";

const server = await createServer({
  root: REPO,
  configFile: false,
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true, hmr: false },
});
try {
  await server.ssrLoadModule(`/${file}`);
} finally {
  await server.close();
}
