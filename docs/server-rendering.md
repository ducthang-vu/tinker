# Server rendering

Tinker can render an app to HTML on a server. It stays a frontend framework: it gives the pieces,
and the app's own server calls them for each request. The work is tracked in
[#421](https://github.com/ducthang-vu/tinker/issues/421).

## How it works

The server keeps the browser's renderer, `DomRenderer`, and gives it a server-side DOM as
`DOCUMENT`, as Angular does. The chosen DOM is [linkedom](https://github.com/WebReflection/linkedom).
Tinker does not depend on it: the server builds the document for each request and passes it in.

Nothing in the framework reads the browser's globals. The page comes from `DOCUMENT` and the
window from `WINDOW`; where there is no window, the tick and the idle preloads run on timers and
the page is not scrolled.

## Hydration

The browser hydrates the server's page: its first render adopts the server's elements and texts,
instead of creating its own, and adds its listeners and bindings to them. Nothing is rendered twice,
and what the user typed or focused before the app started stays
([#432](https://github.com/ducthang-vu/tinker/issues/432)).

The server and the browser should render the same page. Where they do not, what is redone depends
on where the difference is:

- **Inside a block or a view container** (`@if`, `@map`, a router outlet, a `<tk-container>`):
  only that region is rendered again. What the browser builds there from the difference on is
  created, the server's nodes it did not adopt are removed once the page has hydrated, and the
  rest of the page keeps the server's nodes. This covers a list that grows or shrinks while the
  page hydrates, and a block that shows another branch in the browser
  ([#523](https://github.com/ducthang-vu/tinker/issues/523)). Development mode warns:

  ```text
  Hydration rendered a block again: expected <b> in <tk-app>, found <p>. The rest of the page
  keeps the server's nodes: make the server and the browser render the same page.
  ```

- **Anywhere else** (a node of another kind, a node one has and the other has not, outside any
  block): the app stops hydrating, renders the page again off screen, and swaps it in once that
  render has settled. Development mode warns, and names the node:

  ```text
  Hydration failed: expected <p> in <tk-app>, found nothing. The page is rendered again in the
  browser, and swapped in: make the server and the browser render the same page.
  ```

Either way the page always ends up right: a difference costs only time.

What makes a mismatch: a value the two sides compute differently (the time, a random number, the
window's size), or data the server had and the browser has not yet. An `httpResource` hands its
data over by default (below); keep the rest out of the first render.

The server writes a few comments that the HTML would otherwise lose, and the browser removes them
once it has hydrated:

- `<!--tk-sep-->` between two texts next to each other, which the HTML would merge;
- `<!--tk-empty-->` where a text is empty, which the HTML would drop;
- `<!--tk-slot-->` … `<!--/tk-slot-->` around the content a `<slot>` shows;
- `<!--[-->` where the views of a block (`@if`, `@map`…) or a view container (a router outlet, a
  `<tk-container>`) start: they end at the block's anchor, an empty comment.

The content a component shows in its `<slot>` is built before the component, so the browser builds
it again and puts it in place of the server's; the rest is adopted.

## Rendering a request

`renderToString(type, { document, providers, timeout })` renders the root component into the
element of the document that matches its selector, waits for the app's pending work, and returns
the document as HTML, with the status and headers to send it with. The styles of the components
are in its `<head>`, once each.

```ts
import { parseHTML } from "linkedom";
import { provide, renderToString } from "@tinker/core";
import { PAGE_COOKIES, cookieInterceptor, HTTP_INTERCEPTORS } from "@tinker/http";
import { PLATFORM_LOCATION, REQUEST_URL, ServerPlatformLocation } from "@tinker/router";

const { document } = parseHTML(indexHtml); // the app's built page
const { html, status, headers } = await renderToString(AppComponent, {
  document,
  providers: [
    provide(REQUEST_URL, { useValue: request.url }),
    provide(PLATFORM_LOCATION, { useClass: ServerPlatformLocation }),
    provide(PAGE_COOKIES, { useValue: () => request.headers.get("cookie") ?? "" }),
    provide(HTTP_INTERCEPTORS, { useFactory: cookieInterceptor }),
    ...appProviders,
  ],
});
```

- `REQUEST_URL` and `ServerPlatformLocation` let the router match the request's URL. A redirect
  while rendering is read with `redirect()`; see the router's README.
- `PAGE_COOKIES` gives the request's cookies, for the XSRF token and the session cookie; see
  [docs/http.md](http.md).
- The first provider of a token wins, so the request's providers come before the app's, which
  provide the browser's location.

On a server, `renderToString` runs the app's change detection itself, while it waits. An error in
a component's template breaks only that component, as in the browser (see
[docs/change-detection.md](change-detection.md)): it is reported, the component keeps what it last
rendered, and the rest of the page is rendered. Any other error the app throws while it renders,
such as one from an effect, rejects the render. The app is destroyed either way, so nothing of it
runs after the response.

## Build and run

`@tinker/ssr` serves the app from Node, with `requestHandler`, so an app does not write the code
above itself. The app has two more files, both TypeScript:

- `src/main.server.ts` exports `render(page, request)`, which calls `renderToString` with the
  request's providers;
- `src/server.ts` starts a Node server with `requestHandler`, and exports the handler.

`tinker build --ssr` builds the client into `dist/`, as `tinker build` does, and the server into
`dist-server/`: one `main.server.js` per locale, `server.js`, and a manifest. `node
dist-server/server.js` runs it (`PORT` gives the port, 3000 by default), and so does `tinker
preview --ssr`. For each request, the handler sends a file of the client build, or renders the
page in the request's locale, with the status the app set; see the
[README of @tinker/ssr](../packages/ssr/README.md) and [docs/cli.md](cli.md).

The page the handler renders into knows the request's URL, and its `<base>` as an absolute URL,
as a page in a browser does. The scheme is `http`, or the one a proxy names in
`X-Forwarded-Proto`.

The example app is built both ways: `npm run build` for a static host such as GitHub Pages, and
`npm run build:ssr` for a Node host. A page a route shows for unknown URLs (a `**` route) sets its
own 404, as the example's does, since the router matched it.

`src/server.ts` listens only when it is run as a program. A host that calls the handler itself
imports it and gets the handler, with no server started.

## Deploying to Vercel

The example app is deployed to Vercel with server rendering, after each merge into `main`
(`.github/workflows/vercel.yml`), and to GitHub Pages as a static site, as before. Vercel builds
nothing: the workflow builds the app, and sends Vercel the result.

1. `npm run build:vercel` (in `examples/basics`) runs `tinker build --ssr`, then
   `scripts/vercel-output.ts`, which writes `.vercel/output` in Vercel's Build Output API: the
   client's files as static files, without its pages, and one Node function holding `dist/` and
   `dist-server/`, with `dist-server/server.js` as its handler. A request for a file is answered
   from the static files; every other request, each page included, goes to the function.
2. `vercel deploy --prebuilt --prod` uploads `.vercel/output`.

The workflow names the Vercel team and project (`VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`), and reads
the token from the `VERCEL_TOKEN` secret. The project's own builds are off (its Ignored Build Step
is `exit 0`), so a push does not start a Vercel build that would fail.

## Requests during the render

A request with a relative URL, such as `httpResource("data/books.json")`, is sent against the
page's base, on the server as in the browser: the server's page has the request's absolute URL and
base. To send it elsewhere on the server (an internal host, for example), rewrite the URL in an
interceptor: see [Relative URLs on a server](http.md#relative-urls-on-a-server).

## Waiting for pending work

`PendingTasks` counts the work the app is still waiting for. Each HTTP request is a task while it
runs, and so is each router navigation, lazy routes included. `renderToString` runs change
detection until no task is pending, so the page holds the loaded data and the route's title, not
the loading state. Work that ends can start more (a resource that reads loaded data); the check is
made again after each render.

Past `timeout` (10 seconds by default), the page is read as it is, and development mode warns with
the timeout. Other work, such as a `resource` whose loader calls `fetch` itself, is not counted:
it can add a task with `inject(PendingTasks).add()` and call the function it returns when it ends.

## Status and headers

`ServerResponse` is the status and headers of the response. `renderToString` provides one per
request and returns what the app set. The router sets it on a server:

| What happened | Status | Headers |
| --- | --- | --- |
| The route rendered | 200 | |
| No route takes the URL, or a redirect leads to one | 404 | |
| A redirect route, or a navigation while rendering, moved the app | 302 | `Location`: the browser's path |
| The route's lazy children failed to load | 500 | |

A guard that rejects the navigation keeps the status as it is. An app can set its own with
`inject(ServerResponse, { optional: true })`; in a browser there is none.

## Handing data to the browser

An `httpResource` hands what the server loaded to the browser, so the browser's first render
starts with it and sends no request. That is its `ssr` option's default, `"transfer"`; with
`"skip"`, the server does not send the request at all, and the browser does:

```ts
// Loaded on the server and handed over (the default).
readonly todos = httpResource<Todo[]>(() => `/api/todos?page=${this.page()}`, { default: [] });

// Left to the browser: the server renders it loading, and does not wait for it.
readonly inbox = httpResource<Message[]>("/api/inbox", { default: [], ssr: "skip" });
```

The example app's Books card (`examples/basics/src/examples/demos/books`) does this with a static
file, `data/books.json`: on Vercel the server reads it and the browser sends no request; on GitHub
Pages, with no server, the browser reads it itself.

- On the server, the response is kept under its request: the verb, the URL with its params, and
  the body. `renderToString` writes what was kept into the page as one JSON script, with `<`,
  `>`, `&`, U+2028 and U+2029 escaped, so a value cannot end the script.
- In the browser, the first load of the same request takes the response from the page, and the
  resource starts with its value. The resource's `parse` runs on it as on a network response.
- A request that differs in the browser, because one of its inputs differs, is sent as usual.
- Once the first render has settled, the page's values are dropped, so later loads go to the
  network.
- Only a response type of `"auto"` or `"text"` can be handed over. Another is skipped on the
  server; with `ssr: "transfer"` written out, development mode throws.
- Only a response the resource accepted is kept: one its `parse` took, and, with `"auto"`, one
  that is JSON. A body it refuses, such as a login page answered with 200 in place of the data, is
  not written into the page, and the browser sends the request itself.

The values are readable in the page's source. A page whose data is the user's own must not be
stored by a shared cache: send it with `Cache-Control: private`.

### A plain `resource`

Core's `resource`, with a loader of its own, does not know where it runs: it has no `ssr` option.
On the server its loader starts like any other, but the render does not wait for it (unless it adds
a task, as above), and nothing it loads is handed to the browser. The page goes out with the
resource loading, the browser's first render matches it, and the browser loads it again. The
server's load is wasted, but nothing on the page is wrong.

Choose by what the data is for:

- **Data the server's HTML should hold:** load it with `httpResource`, which the render waits for
  and hands to the browser.
- **A loader that must not run on a server** (it is costly, has side effects, or needs the
  visitor's login, which the server's requests do not carry): put the component that owns it in a
  `browserOnly` component or a `@browser` block, below. On the server it is not created, so its
  loader never starts.
- **Anything else:** leave it as it is.

## Components that render only in a browser

A component that cannot run on a server (it reads the window, draws on a canvas, or shows the
user's own data) says so with `browserOnly`:

```ts
@Component({ selector: "tk-map", template: "<canvas></canvas>", browserOnly: true })
export class MapView {}
```

- On a server, its element is rendered empty and marked `tk-browser-only`. The component is not
  created: its constructor, its template, its content and the other directives on its element
  do not run, and the render does not wait for anything it would load.
- In the browser, the page hydrates around it and the component is created in its element, as
  if it were new. The rest of the page keeps the server's nodes.
- Without a server, it renders as any component does.
- A root component is always rendered.

Its element can be given a size in CSS, so the page does not move when the component appears.

Where the parent decides, for one place in its template, a `@browser` block does the same, with
an optional placeholder that the server renders in its place
([control flow](control-flow.md#browser-and-placeholder)):

```html
@browser {
  <tk-map [places]="places()" />
} @placeholder {
  <p>Loading the map…</p>
}
```

As the page hydrates, the browser renders the block's content in place of the placeholder,
without a warning.

## Not there yet

- Hydration is not measured to be faster than render-and-swap yet. To measure how soon the
  example app responds, and whether a page falls back, start its server
  (`npm run build:ssr && npm run preview:ssr` in `examples/basics`), then run
  `npm run measure:ssr -- --runs 10 --cpu 4` there.
