// @vitest-environment node
import { createServer, type Server } from "node:http";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { requestHandler } from "./request-handler.ts";
import { MANIFEST_FILE, type ServerManifest } from "./manifest.ts";

/**
 * A server entry that renders the page's title, the request and the locale, as an app would. The
 * URL `/boom` fails; `/moved` sets a redirect.
 */
const ENTRY = (locale: string) => `
export async function render(page, request) {
  if (request.url.endsWith("/boom")) throw new Error("boom");
  page.body.innerHTML = "<p>" + ${JSON.stringify(locale)} + " " + page.title + " " + request.url
    + " " + request.cookies + "</p>";
  const moved = request.url.endsWith("/moved");
  return {
    html: "<!DOCTYPE html>" + page.documentElement.outerHTML,
    status: moved ? 302 : 200,
    headers: moved ? { location: "/app/elsewhere" } : {},
  };
}
`;

let root: string;
let server: Server;
let origin: string;

/** Writes `files`, by path relative to the build's root. */
function write(files: Readonly<Record<string, string>>): void {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
}

/** Starts a server over the build in `dist-server`, and gives its origin. */
async function serve(): Promise<void> {
  server = createServer(requestHandler({ root: join(root, "dist-server") }));
  await new Promise<void>((resolve) => server.listen(0, resolve));
  origin = `http://localhost:${(server.address() as AddressInfo).port}`;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "tinker-ssr-"));
  const manifest: ServerManifest = {
    client: "../dist",
    base: "/app/",
    locales: [{ path: "", entry: "main.server.mjs" }, { path: "it", entry: "it/main.server.mjs" }],
  };
  write({
    "dist/index.html": "<!doctype html><html><head><title>Home</title></head><body></body></html>",
    "dist/it/index.html": "<!doctype html><html><head><title>Casa</title></head><body></body></html>",
    "dist/assets/app.js": "console.log(1);",
    "dist/assets/data.bin": "bytes",
    "dist-server/main.server.mjs": ENTRY("en"),
    "dist-server/it/main.server.mjs": ENTRY("it"),
    [`dist-server/${MANIFEST_FILE}`]: JSON.stringify(manifest),
    "secret.txt": "outside",
  });
});

afterEach(async () => {
  await new Promise((resolve) => server?.close(resolve));
  rmSync(root, { recursive: true, force: true });
});

describe("requestHandler", () => {
  test("renders a page with the root locale's bundle and page, with the request", async () => {
    await serve();
    const response = await fetch(`${origin}/app/guides?page=2`, { headers: { cookie: "id=7" } });
    expect(response.status)
      .toBe(200);
    expect(response.headers.get("content-type"))
      .toBe("text/html; charset=utf-8");
    expect(await response.text())
      .toContain("<p>en Home /app/guides?page=2 id=7</p>");
  });

  test("renders a path under a locale's folder with that locale's bundle and page", async () => {
    await serve();
    const nested = await fetch(`${origin}/app/it/guides`);
    expect(await nested.text())
      .toContain("<p>it Casa /app/it/guides </p>");
    const folder = await fetch(`${origin}/app/it`);
    expect(await folder.text())
      .toContain("<p>it Casa /app/it </p>");
  });

  test("a path that only starts like a locale's folder is the root locale's", async () => {
    await serve();
    const response = await fetch(`${origin}/app/items`);
    expect(await response.text())
      .toContain("<p>en Home /app/items </p>");
  });

  test("sends the status and headers the app set", async () => {
    await serve();
    const response = await fetch(`${origin}/app/moved`, { redirect: "manual" });
    expect(response.status)
      .toBe(302);
    expect(response.headers.get("location"))
      .toBe("/app/elsewhere");
  });

  test("serves a file of the client build with its content type", async () => {
    await serve();
    const script = await fetch(`${origin}/app/assets/app.js`);
    expect(script.headers.get("content-type"))
      .toBe("text/javascript; charset=utf-8");
    expect(await script.text())
      .toBe("console.log(1);");
    const bytes = await fetch(`${origin}/app/assets/data.bin`);
    expect(bytes.headers.get("content-type"))
      .toBe("application/octet-stream");
  });

  test("answers 404 outside the base", async () => {
    await serve();
    const response = await fetch(`${origin}/other`);
    expect(response.status)
      .toBe(404);
  });

  test("renders, and never serves, a path that leaves the client build", async () => {
    await serve();
    const response = await fetch(`${origin}/app/%2E%2E/secret.txt`);
    expect(await response.text())
      .not.toBe("outside");
  });

  test("renders the base itself, which names a folder and not a file", async () => {
    await serve();
    const response = await fetch(`${origin}/app/`);
    expect(await response.text())
      .toContain("<p>en Home /app/ </p>");
  });

  test("answers 500 when the render fails, and logs the error", async () => {
    const log = vi.spyOn(console, "error")
      .mockImplementation(() => undefined);
    try {
      await serve();
      const response = await fetch(`${origin}/app/boom`);
      expect(response.status)
        .toBe(500);
      expect(log)
        .toHaveBeenCalledWith(new Error("boom"));
    } finally {
      log.mockRestore();
    }
  });

  test("answers 400 to a path that is not valid percent-encoded text", async () => {
    await serve();
    const truncated = await fetch(`${origin}/app/%E0%A4%A`);
    expect(truncated.status)
      .toBe(400);
    const invalidUtf8 = await fetch(`${origin}/app/%E0%A4%41`);
    expect(invalidUtf8.status)
      .toBe(400);
  });

  test("throws at creation when the build has no manifest", () => {
    rmSync(join(root, "dist-server", MANIFEST_FILE));
    expect(() => requestHandler({ root: join(root, "dist-server") }))
      .toThrow("cannot be read: build the app with tinker build --ssr");
  });
});
