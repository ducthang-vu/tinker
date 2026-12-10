// The files of the client build, as a server sends them: a request whose path names a file of
// the build gets that file, with its content type. A path that names a folder, or no file, or a
// file outside the build (`..`), is not a file of the build, and the handler renders it instead.

import { createReadStream, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import type { ServerResponse } from "node:http";
import { None, Some, type Maybe } from "@tinker/functional";

/** The content type of each extension the client build holds; any other is sent as bytes. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/**
 * The file of the client build that `path` names.
 *
 * @param client The client build's folder.
 * @param path The request's path under the base, decoded, such as `assets/index.js`.
 * @returns The file's full path, or None when `path` names no file inside the build.
 */
export function staticFile(client: string, path: string): Maybe<string> {
  const file = join(client, path);
  const inside = relative(client, file);
  const outside = inside === "" || inside === ".." || inside.startsWith(`..${sep}`);
  return !outside && statSync(file, { throwIfNoEntry: false })
    ?.isFile() === true
    ? Some.of(file)
    : None.of();
}

/**
 * Sends `file` as the response, with its content type.
 *
 * @param file The file's full path.
 * @param response The response to write.
 */
export function sendFile(file: string, response: ServerResponse): void {
  response.writeHead(200, {
    "content-type": CONTENT_TYPES[extname(file)
      .toLowerCase()] ?? "application/octet-stream",
  });
  createReadStream(file)
    .pipe(response);
}
