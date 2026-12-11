// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { writeVercelOutput } from "./vercel-output.ts";

let root: string;

/** Writes `content` at `path` under the app, with its folders. */
function write(path: string, content = ""): void {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** The JSON file at `path` under the app's Vercel output. */
function json(path: string): unknown {
  return JSON.parse(readFileSync(join(root, ".vercel", "output", path), "utf8"));
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "tinker-vercel-"));
  write("dist/index.html");
  write("dist/assets/app.js");
  write("dist/it/index.html");
  write("dist/it/assets/app.js");
  write("dist-server/server.js");
  write("dist-server/tinker-server.json", "{}");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

test("puts the client's files in static/, without its pages", () => {
  writeVercelOutput(root);

  const statics = join(root, ".vercel", "output", "static");
  expect(existsSync(join(statics, "assets", "app.js")))
    .toBe(true);
  expect(existsSync(join(statics, "it", "assets", "app.js")))
    .toBe(true);
  expect(existsSync(join(statics, "index.html")))
    .toBe(false);
  expect(existsSync(join(statics, "it", "index.html")))
    .toBe(false);
});

test("makes one Node function of both builds, with the server as its handler", () => {
  writeVercelOutput(root);

  const fn = join(root, ".vercel", "output", "functions", "index.func");
  expect(existsSync(join(fn, "dist", "index.html")))
    .toBe(true);
  expect(existsSync(join(fn, "dist-server", "tinker-server.json")))
    .toBe(true);
  expect(json("functions/index.func/.vc-config.json"))
    .toEqual({
      runtime: "nodejs22.x",
      handler: "dist-server/server.js",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
    });
  expect(json("functions/index.func/package.json"))
    .toEqual({ type: "module" });
});

test("routes a request to a static file when one matches, else to the function", () => {
  writeVercelOutput(root);

  expect(json("config.json"))
    .toEqual({ version: 3, routes: [{ handle: "filesystem" }, { src: "/(.*)", dest: "/index" }] });
});

test("replaces an earlier output", () => {
  write(".vercel/output/static/old.js");

  writeVercelOutput(root);

  expect(existsSync(join(root, ".vercel", "output", "static", "old.js")))
    .toBe(false);
});
