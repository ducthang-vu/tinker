// Tinker basics: one app. Its shell (app/app.ts) routes to its pages
// (app/routes.ts).
// The practical examples are at "/", each card is one topic:
//
// - examples/demos/counter/counter.ts: a component with its own provided store,
//   a directive that changes it, and an output the template listens to.
// - examples/demos/highlight/highlight.ts: directives with host class and attribute
//   bindings, shared by the other files.
// - examples/demos/clock/clock.ts: an @Effect that cleans up when destroyed, and
//   @AfterNextRender.
// - examples/demos/todos/todos.ts: @map over a list, track, the $ variables,
//   destructuring, and the empty case of @match.
// - examples/demos/books/books.ts: httpResource reading a static file, handed from the
//   server to the browser (httpResource's default).
// - examples/demos/in-browser/in-browser.ts: a browserOnly component, and a @browser block
//   with a placeholder, which a server render leaves out.
// - examples/demos/patterns/patterns.ts: @match with each pattern form.
// - examples/demos/notice/notice.ts: a component whose template and CSS are files,
//   next to it.
//
// The guides, chapter by chapter, are at "/guides" (guides/): each chapter starts with the
// simplest use of its topic, then covers the details.
//
// The API reference, generated from the TSDoc, is at "/api" (api/api-docs.ts).

import { bootstrap } from "@tinker/core";
import { App } from "./app/app.ts";
import { appProviders } from "./app/app.config.ts";

// The router finds the folder the app is served under from the page's <base> element. When the
// server rendered the page (main.server.ts), the app replaces it once its first render settles.
bootstrap(App, { providers: appProviders });
