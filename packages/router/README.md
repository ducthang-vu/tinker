# @tinker/router

The router of Tinker: the routes of the app, the URL they match, the components
shown for it, and the navigation between them. It is built on the same signals,
dependency injection and components as the rest of Tinker.

- [Setting up](#setting-up)
- [Routes](#routes)
- [Showing the routes](#showing-the-routes)
- [Links and navigation](#links-and-navigation)
- [Building paths](#building-paths)
- [Guards and redirects](#guards-and-redirects)
- [Lazy routes](#lazy-routes)
- [Navigation events](#navigation-events)
- [The browser location](#the-browser-location)
- [What it does not do](#what-it-does-not-do)

## Setting up

Give the top-level routes to `provideRouter`, and pass the result to `bootstrap`:

```ts
import { bootstrap } from "@tinker/core";
import { provideRouter } from "@tinker/router";
import { App } from "./app.ts";
import { ROUTES } from "./routes.ts";

bootstrap(App, { providers: provideRouter(ROUTES) });
```

The root of the route tree is never shown. The routes you pass are the routes under it.

## Routes

A `Route` is one of three kinds:

- **Page:** a `component`, optionally with `loadChildren`, and guards. It shows
  its component, and the routes it loads show inside it.
- **Group:** `loadChildren`, and no component. The outlet shows
  the first route below it that has a component, so a group can share a parent
  with no page of its own.
- **Redirect:** a `redirect` function, and nothing else that shows or nests. It
  has no component, loader, guards or data.


```ts
const ROUTES: readonly Route[] = [
  { path: "", component: Home },
  {
    path: "todos",
    component: TodosShell,
    loadChildren: () =>
      Promise.resolve([
        { path: "", component: TodoList },
        { path: ":id", component: TodoDetail },
      ]),
  },
  { path: "old", redirect: () => inject(AppPathBuilder).to("todos").build() },
  { path: "**", component: NotFound },
];
```

- `path` is one segment of the URL. `""` takes no segment, so the route shows
  for its parent's URL. `:name` is a param, which takes any one segment and
  puts its value in `params`. `**` takes the rest of the URL, and matches any
  URL, so declare it last.
- The routes a page or group loads are matched against the segments its path
  leaves over, in order. The first one that matches wins. A route with no loaded
  routes below it must match the whole URL. A route's routes are loaded the first
  time a navigation reaches it.
- `data` is static data of a page or group route, read from the `ActivatedRoute`
  of the component it shows (`inject(ActivatedRoute).route.data`).
- `canMatch`, `canActivate`, `canDeactivate` and `loadChildren` are described
  below. `canMatch` applies to every kind of route. `canActivate` and
  `canDeactivate` apply to page and group routes only.

## Showing the routes

Put a `RouterOutlet` where the routed component should appear:

```ts
@Component({
  selector: "app-shell",
  imports: [RouterOutlet],
  template: `<router-outlet></router-outlet>`,
})
export class App {}
```

A component shown by an outlet can read its own route. `ActivatedRoute` holds
its `params`, its `segments`, its `route` and its `parent`:

```ts
@Component({ selector: "todo-detail", template: `<p>Todo {{ id }}</p>` })
export class TodoDetail {
  readonly id = inject(ActivatedRoute).params["id"];
}
```

The router's own state is on `Router`:

- `url`: the current URL, as a signal.
- `match`: the leaf route and the params of every level, as a signal, or
  `undefined` when no route is active. It is set when a navigation commits.
- `activated`: the activated routes, root first.
- `routes`: the route tree the router was given.

## Links and navigation

`RouterLink` is a directive for anchors. Its inputs:

| Input | Meaning |
| --- | --- |
| `routerlink` | The destination: a URL string, or an array of segments. |
| `target` | `_self`, or none, navigates in this tab. Any other target, such as `_blank`, is left to the browser, and the router does not navigate. |
| `queryParams` | The query of the destination. |
| `preserveQueryParams` | Keeps the query of the current URL: `"none"` (the default), `"all"`, or the names to keep. |
| `fragment` | The hash of the destination, without `#`. |
| `state` | The history state of the new entry. |

```html
<a routerlink="/todos/7" [queryParams]="{ tab: 'done' }">Todo 7</a>
```

To navigate from code, inject the router and build the destination with an
`AppPathBuilder`. A component lists the builder in its `providers`:

```ts
@Component({
  selector: "todo-list",
  providers: [AppPathBuilder],
  template: `<button (click)="open(7)">Open 7</button>`,
})
export class TodoList {
  private readonly router = inject(Router);
  private readonly builder = inject(AppPathBuilder);

  open(id: number): void {
    void this.router.navigate(this.builder.to("todos", String(id)).build());
  }
}
```

`navigate` returns a promise of the outcome. Its `kind` is:

- `done`: the navigation committed.
- `cancelled`: a newer navigation replaced it before it committed.
- `rejected`, with a `reason` and a `source` (the step that stopped it):
  - `NO_ROUTE`: no route takes the path. The source is `MATCH`.
  - `GUARD`: a guard said no. The `guard` field holds the stop command, and
    `route` names the route whose guard said it. The source is `MATCH` when a
    `canMatch` denied every route the path could take, `DEACTIVATE_GUARD` for a
    `canDeactivate` guard, or `ACTIVATE_GUARD` for a `canActivate` guard.
  - `FAILED`: a step threw. The `cause` field holds the error.

A rejected or cancelled navigation changes nothing. Back and forward moves go
through the same guards. A rejected back or forward move puts the browser back
on the last committed URL.

## Building paths

`AppPathBuilder` builds an `AppPath`, the only value `navigate` takes. Each
step checks its segments against the routes the router has loaded, so a
path that no loaded route takes is an error when it is built.

A route's routes are loaded the first time a navigation reaches that route. Until
then, the builder accepts any segments under it, as written, and the navigation
that follows checks them: a path no route takes is rejected with reason
`NO_ROUTE`. So a typo under a lazy route is found when the link is followed,
not when the path is built.

- `to(...segments)`: adds segments. One string is split on `/`.
- `parse(url)`: reads a URL. A leading `/` starts at the root. Without it, the
  URL continues from the current position.
- `up()`: goes back to the parent route.
- `relativeTo(route?)`: starts from a route. Without an argument, it starts at
  the route of the component the builder is in. A builder injected at the root
  starts at the root.
- `withQuery(record)`, `withFragment(value)`: add the query and the hash. Both
  come after the path.
- `build()`: returns the `AppPath`. It throws a `ParseError` when no route takes
  the whole path.

A `ParseError` has a `reason` (`NO_ROUTE`, `MALFORMED` or `AMBIGUOUS`), the input, and the
part that failed. `MALFORMED` means a segment is not valid percent-encoding. `AMBIGUOUS` means the
builder took a route for a segment, and the URL would reach a different route, because the route it
took cannot finish the path: `build` refuses to build a link that would go elsewhere.

The builder takes each segment with the first child, in declaration order, that takes it, the same
order the matcher uses. So a `:id` route declared before a `new` route takes `/new`, as a URL does.

A component gets a builder by listing `AppPathBuilder` in its `providers`, and
injecting it:

```ts
@Component({
  selector: "todo-list",
  providers: [AppPathBuilder],
  template: `<a [routerlink]="href(7)">Open 7</a>`,
})
export class TodoList {
  private readonly builder = inject(AppPathBuilder);

  href(id: number): string {
    return this.builder.to("todos", String(id)).build().format();
  }
}
```

`routerLinkActive` adds classes to a link while its destination is the current
page. It sits on the same element as a `RouterLink`, so a link needs a
`routerlink` for it to work:

```html
<a routerlink="/todos" routerLinkActive="active">Todos</a>
<a routerlink="/" routerLinkActive="active" [routerLinkActiveExact]="true">Home</a>
<a routerlink="/todos" [queryParams]="{ tab: 'done' }" routerLinkActive="active"
   [mustMatchQuery]="true">Done</a>
```

- `routerLinkActive`: the class names, separated by spaces.
- `routerLinkActiveExact`: `false` by default, so `/todos` is active on `/todos/7`.
  `true` makes the path the link's own.
- `mustMatchQuery`: `false` by default. `true` also requires the same query.
- `mustMatchFragment`: `false` by default. `true` also requires the same fragment.

`Router.isNavigating` is a signal that is `true` while the latest navigation runs,
including its lazy loads. A spinner reads it:

```ts
@if (router.isNavigating()) { <p>Loading…</p> }
```

## Guards and redirects

A guard decides whether a navigation may go on. It returns a task of a command,
built with the helpers of `@tinker/functional`:

```ts
import { succeed } from "@tinker/functional";
import {
  AllowCommand,
  RedirectCommand,
  RedirectPayload,
  StopCommand,
  StopPayload,
} from "@tinker/router";

const signedIn: Guard = () =>
  succeed(isSignedIn() ? new AllowCommand() : new StopCommand(new StopPayload("sign in first")));
```

- `AllowCommand`: the navigation goes on.
- `StopCommand(new StopPayload(reason?))`: the navigation is rejected with reason `GUARD`.
- `RedirectCommand(new RedirectPayload(path, reason?))`: the navigation goes to
  another `AppPath` instead.

A guard that waits returns a task that succeeds later. Use `fromPromise` for a
promise.

The guards on a route run in this order, for each navigation:

1. `canMatch` gates, while the URL is matched. See [Lazy routes](#lazy-routes).
2. `redirect`, on a redirect route: a function that returns an `AppPath`, or
   `undefined` to leave the navigation alone.
3. `canDeactivate` guards of the routes being left, from the last to the first.
   Each receives the request and the route it leaves.
4. `canActivate` guards of the matched routes, root first.

Then the navigation commits.

A redirect route has no `canActivate`, so its redirect runs before the guards
of the chain. To redirect after a check, return `REDIRECT` from the `canActivate`
guard of a page or group route instead.

## Lazy routes

A route can load the routes under it when a navigation first reaches it:

```ts
{
  path: "api",
  component: ApiShell,
  canMatch: [signedInOnly],
  loadChildren: (signal) =>
    import("./api-routes.ts").then((module) => module.API_CHILDREN),
}
```

- `loadChildren` runs once per route, the first time a navigation reaches it.
  The loaded children are kept with the route, so later navigations use them.
- A load that is still running is shared by the navigations that wait for it.
- The loader receives a signal. It is aborted when the navigations waiting for
  the load have all been superseded. A loader that passes it to `fetch` stops
  its download. A loader using `import()` cannot be stopped once it has started,
  and its children are still kept for the next navigation.
- A failed load is not kept, so a later navigation tries again. The navigation
  that hit the failure is rejected with reason `FAILED`.
- `canMatch` runs before the load. A `STOP` skips the route, so its children
  are not downloaded. A `REDIRECT` sends the navigation elsewhere.
- The route with `loadChildren` shows its own component, if it has one, and the
  loaded children are shown below it. A route that only groups children can
  have no component.

### Preloading

A `PreloadStrategy` decides which top-level lazy routes are downloaded in the background,
before a navigation asks for them. `NoPreloading` (the default) preloads nothing, and
`PreloadAll` preloads every route it is asked about:

```ts
provideRouter(routes, { preload: PreloadAll });
```

A custom strategy is a class that extends `PreloadStrategy`. An app can also provide it
directly. The first provider of a token wins, so a provider listed before `provideRouter`
overrides the `preload` option:

```ts
class PreloadReports extends PreloadStrategy {
  shouldPreload(route: Route): boolean {
    return route.path === "reports";
  }
}

provideRouter(routes);                                  // the default: NoPreloading
// or, listed before provideRouter:
provide(PreloadStrategy, { useClass: PreloadReports });
```

- The strategy is read after a navigation settles, so a provider added before that is used.
- The router only asks about top-level routes that have `loadChildren`, no `canMatch`, and
  no children loaded yet. A route with `canMatch` is never preloaded, so a guarded route's
  code is not downloaded before its guard runs.
- A run starts when the browser is idle, one route at a time. A navigation that starts stops
  the run before its next download. A download already running finishes, and its children
  are kept.
- A failed preload is not kept, so the next navigation loads the route again.
- A start URL that matches no route is not a navigation, so nothing is preloaded until a
  navigation settles.

A URL under a lazy route whose children are not loaded yet is accepted by
`AppPathBuilder` and `parse`. The navigation that loads the children checks it,
so a wrong segment is reported by the navigation, not when the path is built.

## Page titles

A route can have a `title`. When a navigation commits, the router sets the document's title
from the deepest route of the navigation that has one:

```ts
const routes: Route[] = [
  { path: "", component: Home, title: "Home" },
  {
    path: "todos",
    component: Todos,
    title: "Todos",
    loadChildren: () => Promise.resolve([{ path: ":id", component: Todo, title: "Todo" }]),
  },
];
```

- `/todos/7` sets "Todo"; `/todos` sets "Todos". A navigation whose routes have no title leaves
  the title as it was. A rejected navigation sets nothing.
- The router sets the title through the `Title` service, which writes the document that
  `DOCUMENT` provides (`document.title` in the browser; nothing where the app provides no
  document, as on a server). An app can provide its own `Title` before `provideRouter`, to use
  another way to set it.

## Scroll restoration

When a navigation leaves a history entry, the router saves the page's scroll position with that
entry. Once the navigation's page has rendered, the router scrolls: a back or forward move returns
to the position the entry it lands on was left at, and any other navigation goes to the top.

- The position is kept by `Location`, with the entry's key. The app sees its own state, as before.
- The navigation to the URL the app starts at neither reads nor moves the scroll. On a reload
  the browser restores the position itself, and on a server-rendered page the reader may already
  have scrolled before the app took over. The position is saved when a later navigation leaves
  that entry, as for any other.
- The scroll waits for the next render, through the engine's `RenderHooks`. A newer navigation
  that starts first cancels the scroll that has not run yet.
- The page is scrolled through the `VIEWPORT` token. The default is the browser's window. An app
  whose page scrolls inside an element can provide its own `Viewport` before `provideRouter`.
  Without a `WINDOW`, as on a server, the page stays at the top and is not scrolled.
- A page whose height changes after its first render, for example after its own data request, is
  not covered: the scroll happens on the first render only.

## Route params

A component shown for a route with a param (`":id"`) reads it with `routeParam`, in an
injection context such as a field initializer:

```ts
class Todo {
  readonly id = routeParam("id"); // ReadonlySignal<string>: "7" for the URL /todos/7
}
```

- The name must be the param of the component's own route. A name that the route does not
  have throws when the component is created, which catches a typo in the route table.
- A URL that gives the param no value throws when the signal is read.
- A component's `ActivatedRoute` is replaced when its params change, so the component is
  made again and the value never changes under it.

The query and the fragment belong to the whole URL, so they are read from the router's URL,
and they follow every navigation:

```ts
class Todos {
  readonly query = routeQuery();       // ReadonlySignal<Record<string, string>>: { tab: "done" } for /todos?tab=done
  readonly fragment = routeFragment(); // ReadonlySignal<Maybe<string>>: Some("top") for /todos#top
}
```

- A URL with no query gives an empty object. A key the URL does not have is absent from it.
- A URL with no fragment gives None, since a missing fragment is normal.

## Navigation history

`router.history` is a read-only signal of the navigations that committed, oldest first. Each
entry is a `HistoryItem`: the `id` of the navigation and its `destination` path. The trace and the
matched routes are not kept.

- It starts with the first navigation the router makes, since the router subscribes at startup.
- A rejected or cancelled navigation is not added.
- It is built from the router's own events with `scan` over `filter` (both in
  `@tinker/functional`).
- It is not capped, by design. Each entry is an id and a destination, so the history grows by
  a small object per committed navigation.

## Navigation events

`Router.events` is a stream of the navigations. Each navigation publishes
`STARTED` when it begins, then one final event for its outcome: `DONE`,
`CANCELLED`, or `REJECTED`. Each event is an object of the form
`{ type, source, payload }`:

- `source` says what produced the event:
  - `STARTED` has `START`.
  - `DONE` has `COMMIT`.
  - `CANCELLED` has `NEW_NAVIGATION`: a newer navigation replaced it. Its `by`
    field is that navigation's id.
  - `REJECTED` has the step that stopped it: `MATCH` (no route, a `canMatch`
    denial, a failed loader, or the redirect cap), `REDIRECT` (a `redirect`
    that threw),
    `DEACTIVATE_GUARD`, `ACTIVATE_GUARD`, or `COMMIT`.
- `payload` is the outcome: `Done`, `Cancelled`, or `Rejected`.

The types are `NavigationStarted`, `NavigationDone`, `NavigationCancelled` and
`NavigationRejected`, and `NavigationEvent` is their union.

## Changing the routes while the app runs

`Router.resetRoutes(routes, options?)` replaces the top-level routes, and matches
the current URL against them straight away. Routes that were already loaded keep
their children.

By default the current history entry is replaced, so no entry is added and the
URL does not change. With `{ history: "push" }` the URL is navigated to as a new
entry, so Back returns to it.

```ts
inject(Router).resetRoutes([...ROUTES, { path: "beta", component: Beta }]);
inject(Router).resetRoutes(NEW_ROUTES, { history: "push" });
```

If no new route takes the URL, the router shows nothing. To show a page instead,
keep a catch-all route, `{ path: "**", component: NotFound }`, last in the
routes: it takes any URL that the other routes do not.

## Testing routes

`@tinker/router/testing` has what an app's tests need. `provideTestRoutes` gives the
routes over an in-memory location, so tests never touch the browser's history.
It goes into `TestBed.providers(...)`, and `TestBed.build()` returns the fixture.

```ts
const fixture = TestBed.providers(...provideTestRoutes(ROUTES, { url: "/todos/7" }))
  .component(App)
  .build();
const harness = new RouterTestingHarness(fixture);

expect(harness.currentAppPath.format()).toBe("/todos/7");
await harness.navigate(fixture.get(AppPathBuilder).parse("/todos").build());
expect(getOrThrow(harness.currentRoutedComponent, () => new Error("no page")).text())
  .toBe("Todos");
```

`RouterTestingHarness` navigates, waits for the navigation and any loads, and
re-renders. Its getters are `router`, `currentAppPath` (an `AppPath`),
`currentRoutedComponent` (a `Maybe`, `None` when no component is shown), and `title` (a `Maybe`
of the title the router last set; the harness records it, so the document's title is not touched).
A test of a back move calls `moveTo(url)` on the location, which
`fixture.get(PLATFORM_LOCATION)` returns. `nested(route, children)` builds a route
whose children are already loaded, so a test tree needs no loader.

## The browser location

The router reads and writes the browser through `Location`. The app is served
under the folder named by the page's `<base>` element, so routes do not contain
it. `PLATFORM_LOCATION` is the browser's location, and tests provide their own
to replace it.

## On a server

A server provides `ServerPlatformLocation` and the request's URL, `REQUEST_URL`,
before `provideRouter`. The router then matches the request's URL, under the
folder of the page's `<base>`, as it does in the browser. A navigation while the
page renders, such as a redirect route, moves the URL in memory, and
`redirect()` gives the browser's path the app moved to, for the server to answer
with a redirect:

```ts
const providers = [
  provide(REQUEST_URL, { useValue: request.url }),
  provide(PLATFORM_LOCATION, { useClass: ServerPlatformLocation }),
  ...provideRouter(routes),
];
// after rendering
const moved = (injector.resolve(PLATFORM_LOCATION) as ServerPlatformLocation).redirect();
```

Rendered with `renderToString`, the router sets the server's response itself: 302 and a
`Location` header for a redirect, 404 for a URL no route takes, and 500 for a route whose lazy
children fail to load. A navigation is pending work while it runs, so the page is read once the
route and its title are shown; see [docs/server-rendering.md](../../docs/server-rendering.md).

## What it does not do

- There are no resolvers: data is not loaded before a route is shown.
- Lazy routes have no retry policy. A failed load is retried only by the next
  navigation to it. To retry in place, the app catches the `FAILED` outcome and
  navigates again.
- `canMatch` skips a route, so a sibling with the same path can match. Only
  when every route the path could take is denied is the navigation rejected,
  with reason `GUARD` and source `MATCH`.
