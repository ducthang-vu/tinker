import { expect, test } from "vitest";
import { Component, provide, type Provider, renderToString } from "@tinker/core";
import { makeAppPath } from "../destination/app-path.ts";
import { RouterOutlet } from "../directives/router-outlet.ts";
import { PLATFORM_LOCATION, REQUEST_URL, ServerPlatformLocation } from "../location/platform-location.ts";
import type { Route } from "./route.ts";
import { provideRouter } from "./provide-router.ts";

@Component({ selector: "tk-todos", template: "<h1>Todo list</h1>" })
class TodoList {}

@Component({ selector: "tk-app", template: "<router-outlet></router-outlet>", imports: [RouterOutlet] })
class App {}

/** A path with the given segments. */
function at(...segments: string[]) {
  return makeAppPath(segments.map((value) => ({ kind: "segment" as const, value })), {}, undefined);
}

/** A page, an old path that redirects to it, one that redirects nowhere, one that fails to load. */
const routes: Route[] = [
  { path: "todos", component: TodoList, title: "Todos" },
  { path: "old", redirect: () => at("todos") },
  { path: "broken", redirect: () => at("missing") },
  {
    path: "failing",
    component: TodoList,
    loadChildren: () => Promise.reject(new Error("the chunk did not load")),
  },
];

/** The app's page as the server has it: a `<base>` of "/tinker/", and the root's element. */
function page(): Document {
  const document = window.document.implementation.createHTMLDocument("");
  const base = document.createElement("base");
  base.setAttribute("href", "/tinker/");
  document.head.append(base);
  document.body.innerHTML = "<tk-app></tk-app>";
  return document;
}

/** The providers of a server answering a request at `url`. */
function serverProviders(url: string): Provider[] {
  return [
    provide(REQUEST_URL, { useValue: url }),
    provide(PLATFORM_LOCATION, { useClass: ServerPlatformLocation }),
    ...provideRouter(routes),
  ];
}

test("a server renders the route of the request, with its title", async () => {
  const { html, status } = await renderToString(App, {
    document: page(),
    providers: serverProviders("/tinker/todos"),
  });
  expect(html)
    .toContain("<h1>Todo list</h1>");
  expect(html)
    .toContain("<title>Todos</title>");
  expect(status)
    .toBe(200);
});

test("a URL no route takes is answered with 404", async () => {
  const { status } = await renderToString(App, {
    document: page(),
    providers: serverProviders("/tinker/nowhere"),
  });
  expect(status)
    .toBe(404);
});

test("a redirect while rendering is answered with 302 and the Location to go to", async () => {
  const { status, headers } = await renderToString(App, {
    document: page(),
    providers: serverProviders("/tinker/old"),
  });
  expect(status)
    .toBe(302);
  expect(headers)
    .toEqual({ Location: "/tinker/todos" });
});

test("rendered over the browser's own location, a URL no route takes still gives 404", async () => {
  window.history.replaceState(null, "", "/nowhere");
  const { status, headers } = await renderToString(App, {
    document: page(),
    providers: provideRouter(routes),
  });
  expect(status)
    .toBe(404);
  expect(headers)
    .toEqual({});
  window.history.replaceState(null, "", "/");
});

test("a redirect to a path no route takes is answered with 404", async () => {
  const { status, headers } = await renderToString(App, {
    document: page(),
    providers: serverProviders("/tinker/broken"),
  });
  expect(status)
    .toBe(404);
  expect(headers)
    .toEqual({});
});

test("a route that fails to load is answered with 500", async () => {
  const { status } = await renderToString(App, {
    document: page(),
    providers: serverProviders("/tinker/failing"),
  });
  expect(status)
    .toBe(500);
});

test("rendered over the browser's own location, a route it takes gives 200 and no redirect", async () => {
  window.history.replaceState(null, "", "/todos");
  const { html, status, headers } = await renderToString(App, {
    document: page(),
    providers: provideRouter(routes),
  });
  expect(html)
    .toContain("<h1>Todo list</h1>");
  expect(status)
    .toBe(200);
  expect(headers)
    .toEqual({});
  window.history.replaceState(null, "", "/");
});
