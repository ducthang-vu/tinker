// Chapter 4 of the guides: routes and navigation. It starts with the simplest use, two pages
// shown by URL, then covers parameters, navigating from code, links that show the current page,
// nested and lazy routes, and the page for a URL no route takes. The samples are data, shown by
// CodeBlock, and each one was run in a built app.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const ADD_ROUTER = [
  "// package.json, in the app's dependencies, next to @tinker/core:",
  "\"@tinker/router\": \"*\"",
  "",
  "// then, in the app's folder:",
  "npm install",
].join("\n");

const GENERATE_PAGES = [
  "tinker generate component home",
  "tinker generate component about",
].join("\n");

const ROUTES = [
  "import type { Route } from \"@tinker/router\";",
  "import { AboutComponent } from \"./about/about.ts\";",
  "import { HomeComponent } from \"./home/home.ts\";",
  "",
  "export const ROUTES: readonly Route[] = [",
  "  { path: \"\", component: HomeComponent },",
  "  { path: \"about\", component: AboutComponent },",
  "];",
].join("\n");

const MAIN = [
  "import { bootstrap } from \"@tinker/core\";",
  "import { provideRouter } from \"@tinker/router\";",
  "import { App } from \"./app.ts\";",
  "import { ROUTES } from \"./routes.ts\";",
  "",
  "bootstrap(App, { providers: provideRouter(ROUTES) });",
].join("\n");

const APP = [
  "import { Component } from \"@tinker/core\";",
  "import { RouterLink, RouterOutlet } from \"@tinker/router\";",
  "",
  "@Component({",
  "  selector: \"app-root\",",
  "  template: `",
  "    <nav>",
  "      <a routerlink=\"/\">Home</a>",
  "      <a routerlink=\"/about\">About</a>",
  "    </nav>",
  "    <router-outlet></router-outlet>",
  "  `,",
  "  imports: [RouterLink, RouterOutlet],",
  "})",
  "export class App {}",
].join("\n");

const PARAM_ROUTE = [
  "// src/routes.ts: a route with a param is nested under its path",
  "{",
  "  path: \"todos\",",
  "  loadChildren: () => Promise.resolve([{ path: \":id\", component: TodoComponent }]),",
  "},",
].join("\n");

const TODO = [
  "import { Component } from \"@tinker/core\";",
  "import { routeParam } from \"@tinker/router\";",
  "",
  "@Component({",
  "  selector: \"app-todo\",",
  "  template: `<p i18n>Todo {{ id() }}</p>`,",
  "})",
  "export class TodoComponent {",
  "  readonly id = routeParam(\"id\");",
  "}",
].join("\n");

const NAVIGATE = [
  "import { Component, inject } from \"@tinker/core\";",
  "import { AppPathBuilder, Router } from \"@tinker/router\";",
  "",
  "@Component({",
  "  selector: \"app-home\",",
  "  providers: [AppPathBuilder],",
  "  template: `<button (click)=\"openTodo()\">Open todo 3</button>`,",
  "})",
  "export class HomeComponent {",
  "  private readonly router = inject(Router);",
  "  private readonly builder = inject(AppPathBuilder);",
  "",
  "  openTodo(): void {",
  "    void this.router.navigate(this.builder.to(\"todos\", \"3\").build());",
  "  }",
  "}",
].join("\n");

const LINKS = [
  "<nav>",
  "  <a routerlink=\"/\" routerLinkActive=\"active\" [routerLinkActiveExact]=\"true\">Home</a>",
  "  <a routerlink=\"/about\" routerLinkActive=\"active\">About</a>",
  "  <a routerlink=\"/todos/7\">Todo 7</a>",
  "</nav>",
].join("\n");

const LAZY_ROUTE = [
  "// src/routes.ts: a group route loads its routes the first time it is reached",
  "{",
  "  path: \"shop\",",
  "  loadChildren: () => import(\"./shop/shop-routes.ts\").then((module) => module.SHOP_ROUTES),",
  "},",
].join("\n");

const SHOP_ROUTES = [
  "import type { Route } from \"@tinker/router\";",
  "import { ShopHomeComponent } from \"./shop-home.ts\";",
  "",
  "export const SHOP_ROUTES: readonly Route[] = [{ path: \"\", component: ShopHomeComponent }];",
].join("\n");

const NOT_FOUND = [
  "// src/routes.ts: the catch-all route goes last, so it matches only what no other route takes",
  "{ path: \"**\", component: MissingComponent },",
].join("\n");

@Component({
  selector: "tk-routes-and-navigation",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 4</p>
      <h1 i18n>Routes and navigation</h1>
      <p class="lede" i18n>
        The router shows a page for each URL. You list the routes once, give them to the router
        when the app starts, and show the page that matches in an outlet. The first section is the
        simplest use: two pages, each at its own URL. The rest covers parameters, navigating from
        code, lazy routes, and the page for a URL no route takes.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        The router is a package of its own. A generated app does not list it, so add it to the
        app's dependencies, and install again. In this repository, do this in the app inside
        <code>examples/</code>, as chapter 1 describes:
      </p>
      <tk-code-block [code]="addRouter"></tk-code-block>
      <p i18n>Make the two pages with the generator:</p>
      <tk-code-block [code]="generatePages"></tk-code-block>
      <p i18n>
        List the routes. A route with an empty path shows for the root URL. Its
        <code>component</code> is the page:
      </p>
      <tk-code-block [code]="routes"></tk-code-block>
      <p i18n>Give the routes to the router when the app starts, in <code>src/main.ts</code>:</p>
      <tk-code-block [code]="main"></tk-code-block>
      <p i18n>
        The root component shows links, and an outlet where the page of the current URL appears:
      </p>
      <tk-code-block [code]="app"></tk-code-block>
      <p i18n>
        Following the About link shows the About page at <code>/about</code>. A link is an
        anchor with the <code>routerlink</code> attribute, and the router handles the click without
        a page reload.
      </p>

      <h2 i18n>Parameters</h2>
      <p i18n>
        A route path is one segment of the URL. A route for <code>/todos/7</code> is therefore
        nested: the route <code>todos</code> holds a route <code>:id</code>, which takes any
        segment. The value of the param is read by the page with <code>routeParam</code>, which
        returns a signal:
      </p>
      <tk-code-block [code]="paramRoute"></tk-code-block>
      <tk-code-block [code]="todo"></tk-code-block>
      <p i18n>
        <code>routeParam</code> takes the name of the param, without the colon. The page for
        <code>/todos/7</code> then shows Todo 7, and the page for <code>/todos/3</code> shows Todo 3.
      </p>

      <h2 i18n>Navigating from code</h2>
      <p i18n>
        To move to a page from a method, inject the router, and build the destination with
        <code>AppPathBuilder</code>. The builder is listed in the component's providers, and
        <code>navigate</code> takes the path it built:
      </p>
      <tk-code-block [code]="navigate"></tk-code-block>
      <p i18n>
        <code>navigate</code> returns a promise of the outcome. The outcome says whether the
        navigation happened, or was cancelled, or was rejected, for example because no route takes
        the path. A rejected navigation changes nothing.
      </p>

      <h2 i18n>Links that show the current page</h2>
      <p i18n>
        <code>routerLinkActive</code> adds classes to a link while its page is shown. Without
        <code>routerLinkActiveExact</code>, the link to <code>/todos</code> is also active on
        <code>/todos/7</code>. Setting it to true makes the link active only for its own path:
      </p>
      <tk-code-block [code]="links"></tk-code-block>

      <h2 i18n>Lazy routes</h2>
      <p i18n>
        A route can load its routes only when the URL reaches it. The code of those pages is then
        not part of the first download of the app. The example app's API reference works this way.
        The route has no component of its own, only the function that loads its routes:
      </p>
      <tk-code-block [code]="lazyRoute"></tk-code-block>
      <tk-code-block [code]="shopRoutes"></tk-code-block>

      <h2 i18n>A URL no route takes</h2>
      <p i18n>
        A route with the path <code>**</code> takes any URL. Put it last: the router tries the
        routes in order, and the first one that takes the URL wins.
      </p>
      <tk-code-block [code]="notFound"></tk-code-block>

      <h2 i18n>Guards and redirects</h2>
      <p i18n>
        A route can also decide whether a navigation may go on, with guards, or send it somewhere
        else, with a redirect route. These are described in the router's README, in the guards and
        redirects section of <code>packages/router/README.md</code>.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class RoutesAndNavigation {
  readonly addRouter = ADD_ROUTER;
  readonly generatePages = GENERATE_PAGES;
  readonly routes = ROUTES;
  readonly main = MAIN;
  readonly app = APP;
  readonly paramRoute = PARAM_ROUTE;
  readonly todo = TODO;
  readonly navigate = NAVIGATE;
  readonly links = LINKS;
  readonly lazyRoute = LAZY_ROUTE;
  readonly shopRoutes = SHOP_ROUTES;
  readonly notFound = NOT_FOUND;
}
