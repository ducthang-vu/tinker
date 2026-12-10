// The request handler of a server-rendered app: a Node `http` handler, for a plain Node server
// (`createServer(handler)`) or a host's function that takes the same `(request, response)`.
//
//   const handler = requestHandler({ root: import.meta.dirname });
//   createServer(handler).listen(3000);
//
// For each request:
// - outside the base, it answers 404;
// - a path that names a file of the client build gets that file;
// - any other path is rendered: the locale is the one whose path the request's path starts with
//   (`/it/...` is Italian, anything else the root locale), and its server bundle renders the
//   request into a fresh copy of the locale's page. The status, the headers and the HTML are what
//   the app set while it rendered.
//
// The server bundles and the pages are read once, at their first request.

import type { IncomingMessage, ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { originOf, requestPage } from "./request-page.ts";
import { Left, match, Right, type Either } from "@tinker/functional";
import { readManifest, type ServerLocale } from "./manifest.ts";
import { sendFile, staticFile } from "./static-files.ts";
import type { ServerEntry } from "./server-entry.ts";

/** What `requestHandler` takes. */
export interface RequestHandlerOptions {
  /** The server build's folder, which holds its manifest: the folder of the compiled server. */
  readonly root: string;
}

/** A Node `http` handler. */
export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void>;

/** A locale of the build, with its server bundle and its page, each read once. */
interface LoadedLocale {
  readonly path: string;
  readonly entry: () => Promise<ServerEntry>;
  readonly page: () => string;
}

/**
 * The request handler of the server build in `options.root`: it serves the client build's files,
 * and renders every other request with the server bundle of its locale.
 *
 * @param options The server build's folder.
 * @returns The handler.
 * @throws An Error when the server build has no manifest (see `readManifest`).
 */
export function requestHandler(options: RequestHandlerOptions): RequestHandler {
  const manifest = readManifest(options.root);
  const client = join(options.root, manifest.client);
  // The longest path first, so `/it/...` is Italian before the root locale takes it.
  const locales = [...manifest.locales]
    .sort((a, b) => b.path.length - a.path.length)
    .map((locale) => loaded(options.root, client, locale));
  return async (request, response) => {
    // Node sets the URL of every request a server receives; only a client's response lacks one.
    const url = new URL(request.url!, originOf(request.headers));
    await match(decodePath(url.pathname), {
      Left: async () => badRequest(response),
      Right: (path) => route(path, manifest.base, client, locales, url, request, response),
    });
  };
}

/**
 * Routes a decoded path: a path outside the base gets 404, a file of the client build gets that
 * file, and any other path is rendered.
 *
 * @param path The request's decoded path.
 * @param base The base the app is served under, such as `/app/`.
 * @param client The client build's folder.
 * @param locales The locales, the longest path first.
 * @param url The request's URL.
 * @param request The request.
 * @param response The response to write.
 */
async function route(
  path: string,
  base: string,
  client: string,
  locales: readonly LoadedLocale[],
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  if (!path.startsWith(base)) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" })
      .end("Not found");
    return;
  }
  const inBase = path.slice(base.length);
  await match(staticFile(client, inBase), {
    Some: async (file) => sendFile(file, response),
    None: () => render(locales, inBase, url, request, response),
  });
}

/**
 * Decodes the percent-encoding of a request's path. A path that is not valid percent-encoded
 * text (such as `%E0%A4%A`) is a Left, so the handler can answer it.
 *
 * @param pathname The request's path, as the URL gives it.
 * @returns The decoded path, or a Left holding the error of the decoding.
 */
function decodePath(pathname: string): Either<string, unknown> {
  try {
    return Right.of<string, unknown>(decodeURIComponent(pathname));
  } catch (error) {
    return Left.of<unknown, string>(error);
  }
}

/**
 * Answers a request whose path cannot be decoded: 400, with the reason in plain text.
 *
 * @param response The response to write.
 */
function badRequest(response: ServerResponse): void {
  response.writeHead(400, { "content-type": "text/plain; charset=utf-8" })
    .end("Bad request");
}

/**
 * Renders the request with the server bundle of its locale, and writes the response: the status,
 * the headers and the HTML the app set, or 500 when the render fails.
 *
 * @param locales The locales, the longest path first.
 * @param inBase The request's path under the base.
 * @param url The request's URL.
 * @param request The request.
 * @param response The response to write.
 */
async function render(
  locales: readonly LoadedLocale[],
  inBase: string,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  // The root locale's path is "", which every path starts with, so a locale always matches.
  const locale = locales.find((entry) => ofLocale(inBase, entry.path))!;
  try {
    const entry = await locale.entry();
    const result = await entry.render(requestPage(locale.page(), url), {
      url: `${url.pathname}${url.search}`,
      cookies: request.headers.cookie ?? "",
    });
    response.writeHead(result.status, {
      "content-type": "text/html; charset=utf-8",
      ...result.headers,
    })
      .end(result.html);
  } catch (error) {
    console.error(error);
    response.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
      .end("Internal server error");
  }
}

/**
 * Whether `path` is a page of the locale whose path is `localePath`.
 *
 * @param path The request's path under the base, such as `it/guides`.
 * @param localePath The locale's path, such as `it`, or `""` for the root locale.
 * @returns `true` when the path is the locale's folder or under it.
 */
function ofLocale(path: string, localePath: string): boolean {
  return localePath === "" || path === localePath || path.startsWith(`${localePath}/`);
}

/**
 * `locale`, with its server bundle and its page read at their first use, then kept.
 *
 * @param root The server build's folder.
 * @param client The client build's folder.
 * @param locale The locale, as the manifest gives it.
 * @returns The locale, loaded lazily.
 */
function loaded(root: string, client: string, locale: ServerLocale): LoadedLocale {
  let entry: Promise<ServerEntry> | undefined;
  let page: string | undefined;
  return {
    path: locale.path,
    entry: () => {
      entry ??= import(pathToFileURL(join(root, locale.entry)).href) as Promise<ServerEntry>;
      return entry;
    },
    page: () => {
      page ??= readFileSync(join(client, locale.path, "index.html"), "utf8");
      return page;
    },
  };
}
