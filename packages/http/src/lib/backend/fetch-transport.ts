// The default transport: native fetch, with a relative URL resolved against the page's base first.
// A browser's fetch resolves it so already; on a server, fetch has no page and takes only an
// absolute URL, so the server's page (DOCUMENT) gives the base. The transport runs after the
// interceptors: one that rewrote the URL to an absolute one (another host, a proxy) keeps it.

import { DOCUMENT, inject } from "@tinker/core";
import type { HttpTransport } from "./backend.ts";

/**
 * The transport HTTP_PROVIDERS provides: native fetch, the URL resolved against the page's base.
 * Call it in an injection context.
 *
 * @returns The transport.
 */
export function fetchTransport(): HttpTransport {
  const page = inject(DOCUMENT, { optional: true });
  return (url, init) => globalThis.fetch(resolve(url, page), init);
}

/**
 * `url` resolved against the page's base, as a browser's fetch resolves it.
 *
 * @param url The request's URL, with its parameters.
 * @param page The page, or `null` where there is none.
 * @returns The absolute URL; `url` as it is with no page, or with a base that is not absolute.
 */
function resolve(url: string, page: Document | null): string {
  return (page === null ? null : URL.parse(url, page.baseURI))?.href ?? url;
}
