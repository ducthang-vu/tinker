// renderToString: render an application to HTML, on a server. The server gives the document to
// render into, built per request (a server DOM such as linkedom, parsed from the app's page), and
// the request's providers: REQUEST_URL and the server location for the router, PAGE_COOKIES for
// HTTP. The root renders into the page element that matches its selector, as with bootstrap, and
// the whole document is returned as HTML, with the styles the components added to its head.
//
//   const html = renderToString(AppComponent, { document: page, providers });
//
// It renders the first pass only: work that is still pending, such as a data request or the
// router's first navigation, is not waited for.

import { provide, type Provider } from "../di/index.ts";
import { DOCUMENT } from "./internal/tokens.ts";
import type { Class } from "../utils/types.ts";
import { Engine } from "./internal/engine.ts";
import { map, valueOrThrow } from "@tinker/functional";

/** What `renderToString` takes besides the root component. */
export interface RenderToStringOptions {
  /** The document to render into: the server's, built for this request. */
  readonly document: Document;
  /** Providers for the app and the request, as for `bootstrap`. */
  readonly providers?: readonly Provider[];
}

/**
 * Render the application whose root component is `type` into `options.document`, and return the
 * document as HTML. The app is destroyed once the HTML is read.
 *
 * @param type The root component.
 * @param options The document to render into, and the app's providers.
 * @returns The document's HTML, with its doctype.
 * @throws The error that stopped the root from starting, such as a missing host element.
 */
export function renderToString<T extends object>(
  type: Class<T>,
  options: RenderToStringOptions,
): string {
  const engine = Engine.create({
    providers: [provide(DOCUMENT, { useValue: options.document }), ...(options.providers ?? [])],
  });
  const html = map(engine.bootstrap(type), () => {
    engine.flush();
    return htmlOf(options.document);
  });
  engine.destroy();
  return valueOrThrow(html);
}

/**
 * The document as HTML, with its doctype when it has one.
 *
 * @param page The document.
 * @returns Its HTML.
 */
function htmlOf(page: Document): string {
  const doctype = page.doctype === null ? "" : `<!DOCTYPE ${page.doctype.name}>`;
  return `${doctype}${page.documentElement.outerHTML}`;
}
