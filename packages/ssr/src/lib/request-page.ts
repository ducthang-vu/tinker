// The page a request is rendered into: the locale's index.html, parsed on the server, with the
// request's URL. A browser's page knows its own URL, and its base as an absolute URL; a page
// parsed with linkedom knows neither (its baseURI is the <base> element's href as written). The
// app reads them as in a browser: the router and the XSRF interceptor read the URL, and links
// built from the base need it absolute.

import type { IncomingHttpHeaders } from "node:http";
import { parseHTML } from "linkedom";

/**
 * The origin a request was sent to: its `Host` header, with the scheme a proxy in front of the
 * server names in `X-Forwarded-Proto`, or `http`.
 *
 * @param headers The request's headers.
 * @returns The origin, such as `https://example.com`.
 */
export function originOf(headers: IncomingHttpHeaders): string {
  const forwarded = headers["x-forwarded-proto"];
  const scheme = typeof forwarded === "string" ? forwarded.split(",")[0]!.trim() : "http";
  return `${scheme}://${headers.host ?? "localhost"}`;
}

/**
 * Parses `html` into a page for the request to `url`: its `URL` is the request's, and its
 * `baseURI` is its `<base>` resolved against that URL, or the URL itself without a `<base>`.
 *
 * @param html The locale's page.
 * @param url The request's absolute URL.
 * @returns The page.
 */
export function requestPage(html: string, url: URL): Document {
  const { document } = parseHTML(html);
  const base = document.querySelector("base")
    ?.getAttribute("href") ?? "";
  Object.defineProperties(document, {
    URL: { value: url.href },
    baseURI: { value: new URL(base, url).href },
  });
  return document as unknown as Document;
}
