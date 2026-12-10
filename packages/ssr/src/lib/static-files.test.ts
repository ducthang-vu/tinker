// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { None, Some } from "@tinker/functional";
import { staticFile } from "./static-files.ts";

let root: string;
let client: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "tinker-static-"));
  client = join(root, "dist");
  mkdirSync(join(client, "assets"), { recursive: true });
  writeFileSync(join(client, "assets", "app.js"), "");
  writeFileSync(join(root, "secret.txt"), "");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("staticFile", () => {
  test("is the file a path names inside the build", () => {
    expect(staticFile(client, "assets/app.js"))
      .toEqual(Some.of(join(client, "assets", "app.js")));
  });

  test.each([
    ["the build itself", ""],
    ["a folder", "assets"],
    ["a missing file", "assets/none.js"],
    ["the build's parent", ".."],
    ["a file outside the build", "../secret.txt"],
  ])("is None for %s", (_name, path) => {
    expect(staticFile(client, path))
      .toEqual(None.of());
  });
});
