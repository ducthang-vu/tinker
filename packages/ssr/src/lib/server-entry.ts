// The contract between the request handler and the app's server entry (`src/main.server.ts`): the
// handler gives the entry a fresh copy of the locale's page and the request, and the entry renders
// the app into the page with `renderToString`, with the app's providers and the request's.
//
//   export const render: ServerEntry["render"] = (page, request) =>
//     renderToString(App, {
//       document: page,
//       providers: [...appProviders, ...requestProviders(request)],
//     });

import type { RenderResult } from "@tinker/core";

/** What the handler knows of a request, for the app's render. */
export interface RenderRequest {
  /** The path and query of the request, with the base, such as `/tinker/it/guides?page=2`. */
  readonly url: string;
  /** The request's `Cookie` header, or `""` when it has none. */
  readonly cookies: string;
}

/** What the app's server entry exports. */
export interface ServerEntry {
  /**
   * Renders the app for `request` into `page`.
   *
   * @param page A fresh copy of the locale's page, parsed on the server.
   * @param request The request.
   * @returns The HTML, and the status and headers the app set.
   */
  render(page: Document, request: RenderRequest): Promise<RenderResult>;
}
