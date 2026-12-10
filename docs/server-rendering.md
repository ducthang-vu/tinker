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

## Rendering a request

`renderToString(type, { document, providers })` renders the root component into the element of
the document that matches its selector, and returns the document as HTML. The styles of the
components are in its `<head>`, once each.

```ts
import { parseHTML } from "linkedom";
import { provide, renderToString } from "@tinker/core";
import { PAGE_COOKIES, cookieInterceptor, HTTP_INTERCEPTORS } from "@tinker/http";
import { PLATFORM_LOCATION, REQUEST_URL, ServerPlatformLocation } from "@tinker/router";

const { document } = parseHTML(indexHtml); // the app's built page
const html = renderToString(AppComponent, {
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

## Not there yet

- `renderToString` renders the first pass only. Work that is still pending, such as a data
  request or the router's first navigation (and so the route's title), is not waited for:
  [#429](https://github.com/ducthang-vu/tinker/issues/429).
- State is not passed to the browser: [#430](https://github.com/ducthang-vu/tinker/issues/430).
- There is no server build or host entry yet: [#431](https://github.com/ducthang-vu/tinker/issues/431).
- The browser renders the page again; it does not hydrate the server's HTML:
  [#432](https://github.com/ducthang-vu/tinker/issues/432).
