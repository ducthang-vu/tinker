// End-to-end tests of the example app served with server rendering: `tinker build --ssr` builds
// it, and its own server (src/server.ts) serves it. They run with the other browser tests, after a
// merge to main (see .github/workflows/e2e.yml); locally:
//   npm run test:e2e:ssr --workspace @tinker/example-basics

/// <reference types="node" />

import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const PORT = 4174;

export default defineConfig({
  testDir: ".",
  testMatch: "*.ssr.spec.ts",
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
  },
  webServer: {
    // Build the example and its server, then run the server as a host would.
    command: "npm run build:ssr && npm run preview:ssr",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
