# @tinker/ssr

Serving a server-rendered Tinker app from Node. It runs on the server only: an app's browser code
never imports it.

`tinker build --ssr` builds the app twice: the client, as `tinker build` does, and a server
bundle per locale, with a manifest (`tinker-server.json`). The app's own server, `src/server.ts`,
hands each request to `requestHandler`:

```ts
// src/server.ts
import { createServer } from "node:http";
import { requestHandler } from "@tinker/ssr";

const handler = requestHandler({ root: import.meta.dirname });
createServer(handler)
  .listen(Number(process.env.PORT ?? 3000));

export default handler;
```

For each request, the handler:

- answers 404 outside the base the app was built with;
- sends a file of the client build when the path names one, with its content type;
- renders any other path with the server bundle of its locale: `/it/...` is Italian when `it` is a
  locale's path, anything else the root locale. The status, headers and HTML are what the app set
  while it rendered; a render that fails answers 500 and logs the error.

The handler takes the same `(request, response)` as a Node `http` server, so a host whose
functions take that signature can export it as they are.

## The server entry

The bundle of each locale is built from the app's `src/main.server.ts`, which exports `render`
(a `ServerEntry`). The handler gives it a fresh copy of the locale's page, parsed on the server,
and the request (a `RenderRequest`: its URL and its cookies):

```ts
// src/main.server.ts
import { provide, renderToString } from "@tinker/core";
import type { ServerEntry } from "@tinker/ssr";
import { PLATFORM_LOCATION, REQUEST_URL, ServerPlatformLocation } from "@tinker/router";
import { PAGE_COOKIES } from "@tinker/http";
import { App } from "./app/app.ts";
import { appProviders } from "./app/app.config.ts";

export const render: ServerEntry["render"] = (page, request) =>
  renderToString(App, {
    document: page,
    // The first provider of a token wins, so the server's come before the app's.
    providers: [
      provide(REQUEST_URL, { useValue: request.url }),
      provide(PLATFORM_LOCATION, { useClass: ServerPlatformLocation }),
      provide(PAGE_COOKIES, { useValue: () => request.cookies }),
      ...appProviders,
    ],
  });
```

See [Server rendering](../../docs/server-rendering.md) for what `renderToString` does, and how
the browser takes over the page.
