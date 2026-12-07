import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { localeFolders, MARKER, notFoundPage, rewriteSite, withRestore } from "./pages-spa.mjs";

test("the 404 page redirects to the index of the locale the path is in", () => {
  const page = notFoundPage("/tinker/", ["it"]);
  assert.ok(page.includes(MARKER));
  assert.ok(page.includes("var base = \"/tinker/\";"));
  assert.ok(page.includes("var folders = [\"it\"];"));
  assert.ok(page.includes("location.replace(base + folder"));
});

test("the restore script goes into the head once, before the app's scripts", () => {
  const html = "<html><head><title>x</title></head><body><script type=\"module\"></script></body></html>";
  const restored = withRestore(html);
  assert.ok(restored.indexOf(MARKER) < restored.indexOf("</head>"));
  assert.ok(restored.indexOf(MARKER) < restored.indexOf("type=\"module\""));
  assert.equal(withRestore(restored), restored);
});

test("the locale folders are the paths of the locales other than the root", () => {
  const settings = { i18n: { sourceLocale: "en", locales: { en: { path: "" }, it: { path: "it" }, fr: { path: "fr" } } } };
  assert.deepEqual(localeFolders(settings), ["it", "fr"]);
});

test("rewriting a site writes 404.html and restores each locale's index", () => {
  const site = mkdtempSync(path.join(os.tmpdir(), "tinker-pages-spa-"));
  try {
    mkdirSync(path.join(site, "it"));
    writeFileSync(path.join(site, "index.html"), "<html><head></head><body></body></html>");
    writeFileSync(path.join(site, "it", "index.html"), "<html><head></head><body></body></html>");
    rewriteSite(site, "/tinker/", ["it"]);
    rewriteSite(site, "/tinker/", ["it"]);
    assert.ok(readFileSync(path.join(site, "404.html"), "utf8")
      .includes("var base = \"/tinker/\";"));
    for (const index of ["index.html", path.join("it", "index.html")]) {
      const html = readFileSync(path.join(site, index), "utf8");
      assert.equal(html.split(MARKER).length - 1, 1, `${index} has the script once`);
    }
  } finally {
    rmSync(site, { recursive: true, force: true });
  }
});
