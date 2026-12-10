// The server entry of the app: it renders one request to HTML. `tinker build --ssr` builds it once
// per locale, and the server (server.ts) calls the bundle of the request's locale. The browser
// then starts the app from main.ts, which takes the page over.

import { provide, renderToString } from "@tinker/core";
import { PLATFORM_LOCATION, REQUEST_URL, ServerPlatformLocation } from "@tinker/router";
import type { ServerEntry } from "@tinker/ssr";
import { App } from "./app/app.ts";
import { appProviders } from "./app/app.config.ts";

/**
 * Renders the request into the locale's page, with the app's providers and the router reading the
 * request's URL.
 *
 * @param page A fresh copy of the locale's page, parsed on the server.
 * @param request The URL and the cookies of the request.
 * @returns The status, headers and HTML of the page.
 */
export const render: ServerEntry["render"] = (page, request) =>
  renderToString(App, {
    document: page,
    // The first provider of a token wins, so the server's come before the app's.
    providers: [
      provide(REQUEST_URL, { useValue: request.url }),
      provide(PLATFORM_LOCATION, { useClass: ServerPlatformLocation }),
      ...appProviders,
    ],
  });
