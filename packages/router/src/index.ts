// The public API of the router: the route table, the router, and the location it reads and writes.

export type { Route } from "./lib/router/route.ts";
export { Router } from "./lib/router/router.ts";
export type { HistoryItem } from "./lib/router/router.ts";
export type {
  NavigationCancelled,
  NavigationDone,
  NavigationEvent,
  NavigationRejected,
  NavigationStarted,
} from "./lib/router/navigation-event.ts";
export type { NavigateOptions, ResetRoutesOptions } from "./lib/router/router.ts";
export type { AppPath } from "./lib/destination/app-path.ts";
export { ActivatedRoute } from "./lib/state/activated-route.ts";
export { RouterOutlet } from "./lib/directives/router-outlet.ts";
export { RouterLink } from "./lib/directives/router-link.ts";
export { RouterLinkActive } from "./lib/directives/router-link-active.ts";
export { AppPathBuilder, ParseError } from "./lib/destination/app-path-builder.ts";
export { NextRouteWithComponent } from "./lib/state/next-route-with-component.ts";
export { NEXT_RENDER_HOOKS, type NextRenderHooks } from "./lib/state/scroll-restoration.ts";
export { Title } from "./lib/state/title.ts";
export { browserViewport, VIEWPORT, type Viewport } from "./lib/state/viewport.ts";
export { routeParam } from "./lib/state/route-param.ts";
export { routeFragment, routeQuery } from "./lib/state/route-query.ts";
export type { RouteMatch, RouteParams } from "./lib/router/match.ts";
export { type ProvideRouterOptions, provideRouter } from "./lib/router/provide-router.ts";
export { NoPreloading, PreloadAll, PreloadStrategy } from "./lib/router/preload.ts";
export { Location } from "./lib/location/location.ts";
export { browserPlatformLocation, PLATFORM_LOCATION } from "./lib/location/platform-location.ts";
export type { PlatformLocation } from "./lib/location/platform-location.ts";
export {
  AllowCommand,
  type DeactivateGuard,
  type Guard,
  RedirectCommand,
  RedirectPayload,
  type RouteGuardCommand,
  StopCommand,
  StopPayload,
} from "./lib/pipeline/guard-step.ts";
