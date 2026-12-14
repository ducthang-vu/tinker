// The router: the current URL, the matched route and params, the list of activated routes, and
// `navigate`. It reads and writes the URL through Location, so it follows back and forward moves.

import { computed, inject, type Injector, PendingTasks, type ReadonlySignal, runInInjectionContext, ServerResponse, signal } from "@tinker/core";
import { NoPreloading, PreloadStrategy } from "./preload.ts";
import { preloadInBackground } from "./preloader.ts";
import { BrowserIdleScheduler, IDLE_SCHEDULER } from "./idle-scheduler.ts";
import { Title } from "../state/title.ts";
import { ScrollRestoration } from "../state/scroll-restoration.ts";
import { type Stream } from "@tinker/functional";
import { type NavigationDone, type NavigationEvent, finalEventOf } from "./navigation-event.ts";
import { type AppPath, makeAppPath } from "../destination/app-path.ts";
import { ActivatedRoute } from "../state/activated-route.ts";
import type { Location } from "../location/location.ts";
import { PLATFORM_LOCATION, type PlatformLocation, ServerPlatformLocation } from "../location/platform-location.ts";
import { type LevelMatch, matchChain, matchOfChain, type RouteMatch, type RouteParams } from "./match.ts";
import type { Route } from "./route.ts";
import { seedChildren } from "./lazy-children.ts";
import { parseAppPath } from "../destination/app-path-parse.ts";
import { None, fromNullable, map, match, use, type Maybe, Emitter, filter, run, scan, switchMap, Superseded, type Switched, type Cancel, type Task } from "@tinker/functional";
import { createPipeline } from "../pipeline/pipeline.ts";
import { createMatchStep } from "../pipeline/match-step.ts";
import { createRedirectStep } from "../pipeline/redirect-step.ts";
import { createDeactivateStep, createGuardStep } from "../pipeline/guard-step.ts";
import { createCommitStep } from "../pipeline/commit-step.ts";
import { follow, rejectionOf } from "../pipeline/follow.ts";
import type { MatchedRequest, NavigationRequest } from "../pipeline/request.ts";
import type { Done, NavigationOutcome, NavigationRef, Rejected } from "../pipeline/navigation-outcome.ts";
import type { Stop } from "../pipeline/stop.ts";

/** A committed navigation in the history: its id, and the destination it went to. */
export interface HistoryItem {
  /** The id of the navigation. */
  readonly id: number;
  /** The path the navigation committed to. */
  readonly destination: AppPath;
}

/** How `resetRoutes` matches the current URL again. */
export interface ResetRoutesOptions {
  /**
   * `replace` (the default) replaces the current history entry, so Back does not return to it.
   * `push` navigates to the URL as a new entry, so Back returns to it.
   */
  readonly history?: "replace" | "push";
}

/** The options of `navigate`. */
export interface NavigateOptions {
  /** The state of the new history entry, `null` when none is given. */
  readonly state?: unknown;
}

/** The path and state of the last committed navigation. */
interface Committed {
  /** The path the router is at: the root until the first navigation commits. */
  readonly destination: AppPath;
  /** The history state of the entry. */
  readonly state: unknown;
}

/** The status a server answers with for a navigation that was rejected, by its reason. */
const REJECTED_STATUS: Readonly<Partial<Record<Rejected["reason"], number>>> = {
  NO_ROUTE: 404,
  FAILED: 500,
};

/** The router: the current URL, the matched route, the activated routes, and navigate. */
export class Router {
  /**
   * The path the router is at: the last committed navigation's `AppPath`, relative to the app. The
   * folder the app is served under (the page's `<base>`) is not in it. Before the first navigation
   * commits it is the root. For the browser's own URL, such as an anchor's `href`, use
   * `Location.buildBrowserUrl(path.format())`.
   *
   * @example
   * ```ts
   * const path = inject(Router).url();               // the AppPath of /todos/7?tab=done
   * path.format();                                   // "/todos/7?tab=done", on any base folder
   * inject(Location).buildBrowserUrl(path.format()); // "/tinker/todos/7?tab=done" under /tinker/
   * ```
   */
  readonly url: ReadonlySignal<AppPath>;
  /** The route that matches the current URL and its params, or undefined when none does. */
  readonly match: ReadonlySignal<RouteMatch | undefined>;
  /** The activated routes for the current URL, root first. The first one never changes. */
  readonly activated: ReadonlySignal<readonly ActivatedRoute[]>;
  /** The activated route of the root: the first of the list, which never changes. */
  readonly rootRoute: ActivatedRoute;
  /** The route tree, read by the path builder on each step. */
  readonly routes: ReadonlySignal<Route>;
  private readonly root: Route;
  private readonly location: Location;
  private readonly list = signal<readonly ActivatedRoute[]>([]);
  /** Whether the latest navigation is still running, including its lazy loads. */
  private readonly navigatingState = signal(false);
  /** The leaf of the committed chain, with its params: what `match` shows. */
  private readonly leaf = signal<RouteMatch | undefined>(undefined);
  private readonly requests = Emitter.create<NavigationRequest>();
  private readonly eventSource = Emitter.create<NavigationEvent>();
  /** The navigation events: STARTED when a navigation begins, then DONE, CANCELLED, or REJECTED. */
  readonly events: Stream<NavigationEvent>;
  /**
   * Whether the latest navigation is still running, including its lazy loads. It is `false` once
   * that navigation has settled; a navigation superseded by a newer one does not clear it.
   */
  readonly isNavigating: ReadonlySignal<boolean>;
  /** The promises of the navigations not yet settled, by request id. */
  private readonly waiting = new Map<number, (outcome: NavigationOutcome) => void>();
  private readonly pipeline: (request: NavigationRequest) => Task<MatchedRequest, Stop | Error>;
  private readonly stopRouting: Cancel;
  private readonly stopPops: () => void;
  private readonly stopHistory: Cancel;
  /** The committed navigations, oldest first, as the router has published them. */
  private readonly historyState = signal<readonly HistoryItem[]>([]);
  /**
   * The outcomes of the navigations that committed, oldest first. The router adds one for each
   * committed navigation, from its own events, from startup.
   */
  readonly history: ReadonlySignal<readonly HistoryItem[]>;
  /** The last committed path and state: where a rejected back or forward move returns to. */
  private readonly committedState = signal<Committed>({
    destination: makeAppPath([], {}, undefined),
    state: null,
  });

  /** The path the router is at: the root until the first navigation commits. */
  private readonly committedPath = computed(() => this.committedState().destination);
  private nextId = 1;
  private latestId = 0;
  /**
   * The id of the navigation to the URL the app starts at. It neither saves nor restores the
   * scroll: the page has not been scrolled by the router yet, and the browser (or the reader, on a
   * server-rendered page) has already placed it.
   */
  private startId = 0;
  /** The scroll restoration: saves the scroll position when a navigation leaves an entry. */
  private readonly scroll: ScrollRestoration;
  /** Counts the starts and the settled navigations: a background run stops when it changes. */
  private runs = 0;
  private readonly injector: Injector;
  /** The app's pending tasks: a navigation is one while it runs. Absent outside an engine. */
  private readonly pending: PendingTasks | null;
  /** The server's response, which the navigation that settles sets. Absent in a browser. */
  private readonly response: ServerResponse | null;
  /** The location the router writes, read for where the app moved to on a server. */
  private readonly platform: PlatformLocation | null;
  /** Marks the navigation in progress done, while one runs. */
  private navigationDone: (() => void) | undefined;

  /**
   * The router over a route tree, reading and writing the URL through `location`.
   *
   * @param root The root of the route tree, which is never shown.
   * @param location The router's view of the browser location.
   * @param injector The injector whose context the routes' guards and redirects run in.
   */
  constructor(root: Route, location: Location, injector: Injector) {
    this.root = root;
    this.location = location;
    this.injector = injector;
    const server = runInInjectionContext(injector, () => ({
      pending: inject(PendingTasks, { optional: true }),
      response: inject(ServerResponse, { optional: true }),
      platform: inject(PLATFORM_LOCATION, { optional: true }),
    }));
    this.pending = server.pending;
    this.response = server.response;
    this.platform = server.platform;
    this.scroll = runInInjectionContext(injector, () => inject(ScrollRestoration));
    this.url = this.committedPath;
    this.routes = signal<Route>(root);
    this.events = this.eventSource.stream;
    this.isNavigating = this.navigatingState;
    this.rootRoute = new ActivatedRoute(root, {}, [], None.of());
    this.match = this.leaf;
    this.activated = this.list;
    this.pipeline = createPipeline({
      match: createMatchStep(root, { injector }),
      redirect: createRedirectStep(injector),
      deactivate: createDeactivateStep(injector),
      guards: createGuardStep(injector),
      commit: createCommitStep({
        browser: location,
        prepare: (matched) => this.prepareActivation(matched.chain),
      }),
    });
    // One navigation at a time: a newer request supersedes the one still running.
    this.stopRouting = run(
      switchMap(this.requests.stream, (request) => {
        // A navigation that starts stops any background preloading run, and saves the scroll
        // position of the entry it leaves. The start leaves no entry, so it saves nothing, and
        // reading the position before the first render would force a layout for nothing.
        this.runs += 1;
        this.scroll.cancelPending();
        if (request.id !== this.startId) {
          this.scroll.save();
        }
        const started = this.started(request);
        this.navigatingState.set(true);
        this.navigationDone ??= this.pending?.add();
        this.eventSource.emit({ type: "STARTED", source: "START", payload: started });
        return follow(this.pipeline, started);
      }),
      { next: (item) => this.settle(item) },
    );
    // A back or forward move is a navigation too: it goes through the guards like any other.
    this.stopPops = location.onPop((url, state) => this.popped(url, state));
    // The history is the committed navigations, from the router's own events: only a DONE event
    // is kept, and each one is added to the list.
    this.history = this.historyState;
    this.stopHistory = run(
      scan(
        filter(this.events, isDone),
        (history: readonly HistoryItem[], event) => [...history, historyItemOf(event.payload)],
        [] as readonly HistoryItem[],
      ),
      { next: (history) => this.historyState.set(history) },
    );
    // The URL the app starts at is a navigation too: a lazy route on it loads before it is shown.
    this.activate(undefined);
    this.start(location.url(), location.state());
  }

  /**
   * Runs the URL the app starts at through the pipeline, as a navigation that replaces the entry it
   * is on. A URL no route takes shows nothing, as it did before. It leaves the scroll alone: on a
   * reload the browser restores the position itself, and on a server-rendered page the reader may
   * have scrolled before the app took over.
   *
   * @param url The URL the browser is on.
   * @param state The state of the entry.
   */
  private start(url: string, state: unknown): void {
    this.startId = this.nextId;
    this.popped(url, state);
  }

  /**
   * Matches the current URL again after the routes changed. Unlike a browser move, nothing is
   * restored: a URL no new route takes shows nothing until the URL changes.
   *
   * @param url The URL the browser is on.
   * @param state The state of the entry.
   */
  private rematch(url: string, state: unknown): void {
    use(parseAppPath(this.root, url), {
      Right: () => this.popped(url, state),
      Left: () => this.activate(undefined),
    });
  }

  /**
   * Go to `destination` as a new history entry, with `options.state`. The navigation runs through
   * the guards and redirects of the matched routes. It resolves with its outcome: `done` when it
   * commits; `cancelled` when a newer navigation replaces it first; and `rejected`, with the
   * reason: `no-route` when no route takes the path, `guard` when a guard said no (naming the
   * route), or `failed` when a step threw (with the cause). A rejected or cancelled navigation
   * changes nothing.
   *
   * @param destination Where to go, built by the injected `AppPathBuilder`.
   * @param options The state of the new history entry.
   * @returns A promise of the outcome of the navigation.
   */
  navigate(destination: AppPath, options: NavigateOptions = {}): Promise<NavigationOutcome> {
    const id = this.nextId;
    this.nextId += 1;
    this.latestId = id;
    const request: NavigationRequest = {
      id,
      destination,
      state: options.state ?? null,
      arrival: "push",
      redirectFrom: [],
      activatedRoutes: [],
      trace: [],
    };
    return new Promise<NavigationOutcome>((resolve) => {
      this.waiting.set(id, resolve);
      this.requests.emit(request);
    });
  }

  /**
   * Replaces the routes the router matches, and matches the current URL against them again. By
   * default the URL is kept and the current history entry replaced, so no entry is added. With
   * `history: "push"` the URL is navigated to as a new entry, so Back returns to it. If no new
   * route takes the URL, nothing is shown until the URL changes.
   *
   * @param routes The new top-level routes.
   * @param options How the current URL is matched again.
   */
  resetRoutes(routes: readonly Route[], options: ResetRoutesOptions = {}): void {
    seedChildren(this.root, routes);
    if (options.history !== "push") {
      this.rematch(this.location.url(), this.location.state());
      return;
    }
    use(parseAppPath(this.root, this.location.url()), {
      Right: (destination) => {
        void this.navigate(destination, { state: this.location.state() });
      },
      Left: () => this.activate(undefined),
    });
  }

  /** Stops routing navigations when the injector is destroyed. */
  onDestroy(): void {
    this.stopRouting();
    this.stopPops();
    this.stopHistory();
  }

  /**
   * Updates the activated routes to `chain`, keeping the instances that are still the same.
   *
   * @param chain The levels the current URL matches, root first.
   */
  private activate(chain: readonly LevelMatch[] | undefined): void {
    this.prepareActivation(chain)();
  }

  /**
   * Computes the activated routes and the leaf for `chain`, and returns the function that sets them
   * with the title. Nothing is set until that function is called, so a commit that fails before it
   * leaves the router as it was.
   *
   * @param chain The levels the committed URL matches, root first.
   * @returns The function that sets the activated routes and the title.
   */
  private prepareActivation(chain: readonly LevelMatch[] | undefined): () => void {
    const list = activatedFor(this.rootRoute, this.list(), chain);
    const leaf = matchOfChain(chain);
    return () => {
      this.list.set(list);
      this.leaf.set(leaf);
      if (chain !== undefined) {
        this.setTitle(chain);
      }
    };
  }

  /**
   * Sets the document's title from the deepest route of `chain` that has one. A chain with no title
   * leaves the title as it was. The Title service is read now, so one provided after the router was
   * created still applies. A router with no Title service sets nothing.
   *
   * @param chain The levels the committed URL matches, root first.
   */
  private setTitle(chain: readonly LevelMatch[]): void {
    const titles = chain.flatMap((level) =>
      level.route.title === undefined ? [] : [level.route.title]);
    const title = titles.at(-1);
    const service = runInInjectionContext(this.injector, () => inject(Title, { optional: true }));
    if (title !== undefined && service !== null) {
      service.set(title);
    }
  }

  /**
   * The request as the pipeline starts it: the route it leaves is the last committed one.
   *
   * @param request The request, as `navigate` or a back move made it.
   * @returns The request with its origin set.
   */
  private started(request: NavigationRequest): NavigationRequest {
    return { ...request, activatedRoutes: this.list() };
  }

  /**
   * A back or forward move: the browser has already moved, so the move is a navigation with
   * arrival `pop`. A URL that no route takes is restored at once, since there is no navigation to
   * report it.
   *
   * @param url The URL the browser moved to.
   * @param state The state of the entry the browser moved to.
   */
  private popped(url: string, state: unknown): void {
    const id = this.nextId;
    this.nextId += 1;
    this.latestId = id;
    use(parseAppPath(this.routes(), url), {
      Right: (destination) => {
        this.requests.emit({
          id,
          destination,
          state,
          arrival: "pop",
          redirectFrom: [],
          activatedRoutes: [],
          trace: [],
        });
      },
      // No route takes the URL. On a server, where this is the URL of the request, the answer is
      // 404; in a browser, it is a back or forward move, which is undone.
      Left: () => {
        this.response?.setStatus(404);
        this.restore();
      },
    });
  } /**
   * Puts the browser back on the last committed URL, replacing the entry, so the routes and the
   * browser agree again after a rejected back or forward move.
   */

  /**
   *
   */
  private restore(): void {
    this.location.replace(this.committedState().destination.format(), this.committedState().state);
  }

  /**
   * Resolves the promise of a navigation that has settled.
   *
   * @param item The settled navigation: its request and its outcome.
   */
  private settle(item: Switched<NavigationRequest, MatchedRequest, Rejected | Error>): void {
    const navigation: NavigationRef = {
      id: item.value.id,
      destination: item.value.destination,
      trace: item.value.trace,
    };
    const outcome = match<MatchedRequest, Rejected | Superseded | Error, NavigationOutcome>(
      item.outcome,
      {
        Right: (committed) => ({ kind: "done", navigation: committed, meta: committed.trace }),
        Left: (reason) => {
          if (reason instanceof Superseded) {
            return { kind: "cancelled", navigation, by: this.latestId, meta: navigation.trace };
          }
          return rejectionOf(navigation, reason);
        },
      },
    );
    if (outcome.kind === "done") {
      this.committedState.set({
        destination: outcome.navigation.destination,
        state: outcome.navigation.state,
      });
    } else if (outcome.kind === "rejected" && item.value.arrival === "pop") {
      this.restore();
    }
    // Every navigation has a waiting promise, so the lookup always finds one.
    if (item.value.id === this.latestId) {
      this.navigatingState.set(false);
    }
    this.eventSource.emit(finalEventOf(outcome));
    map(fromNullable(this.waiting.get(item.value.id)), (resolve) => resolve(outcome));
    this.waiting.delete(item.value.id);
    if (outcome.kind === "done" && item.value.id !== this.startId) {
      this.scroll.restore(item.value.arrival);
    }
    if (item.value.id === this.latestId) {
      this.preloadAfterSettle();
      this.report(outcome);
      const done = this.navigationDone;
      this.navigationDone = undefined;
      done?.();
    }
  }

  /**
   * On a server, sets the response from the navigation that settled: a redirect when the app
   * moved away from the request's URL, 404 when no route takes it, 500 when its route failed to
   * load. A guard's rejection keeps the status the app set. In a browser there is no
   * response, and nothing is set.
   *
   * @param outcome How the latest navigation ended.
   */
  private report(outcome: NavigationOutcome): void {
    if (this.response === null) {
      return;
    }
    // Only a navigation that committed moves the app: a rejected one only puts the location back.
    const moved = outcome.kind === "done" && this.platform instanceof ServerPlatformLocation
      ? this.platform.redirect()
      : undefined;
    const rejected = outcome.kind === "rejected" ? REJECTED_STATUS[outcome.reason] : undefined;
    if (moved !== undefined) {
      this.response.setStatus(302);
      this.response.setHeader("Location", moved);
    } else if (rejected !== undefined) {
      this.response.setStatus(rejected);
    }
  }

  /**
   * Starts a background run that preloads the routes the strategy chooses. The strategy is read
   * now, so one provided after the router was created still applies. A router with no strategy
   * preloads nothing.
   */
  private preloadAfterSettle(): void {
    this.runs += 1;
    const run = this.runs;
    const { strategy, idle } = runInInjectionContext(this.injector, () => ({
      strategy: inject(PreloadStrategy, { optional: true }),
      idle: inject(IDLE_SCHEDULER, { optional: true }) ?? new BrowserIdleScheduler(),
    }));
    void preloadInBackground(
      this.root,
      strategy ?? new NoPreloading(),
      () => run !== this.runs,
      idle,
    );
  }
}

/**
 * The activated routes for `chain`, root first. The levels that keep their previous instance are
 * the leading ones that are unchanged: a level under a changed level is made again too, since its
 * component sits inside the view of the one above.
 * @param rootRoute
 * @param previous
 * @param chain
 * @returns The activated routes, root first, with the kept instances reused.
 */
function activatedFor(
  rootRoute: ActivatedRoute,
  previous: readonly ActivatedRoute[],
  chain: readonly LevelMatch[] | undefined,
): readonly ActivatedRoute[] {
  if (chain === undefined) {
    return [rootRoute];
  }
  const levels = chain.slice(1);
  const kept = keptPrefix(previous.slice(1), levels);
  return levels.reduce<readonly ActivatedRoute[]>(
    (made, level, index) => [
      ...made,
      kept[index] ?? new ActivatedRoute(level.route, level.params, level.segments, lastOf(made)),
    ],
    [rootRoute],
  );
}

/**
 * The last activated route of a non-empty list, which is the parent of the next level.
 * @param made
 * @returns The last activated route as a Maybe: None for an empty list.
 */
function lastOf(made: readonly ActivatedRoute[]): Maybe<ActivatedRoute> {
  return fromNullable(made[made.length - 1]);
}

/**
 * The previous instances of the leading levels that are still the same, in order.
 * @param previous
 * @param levels
 * @returns The previous instances that are still the same, in order.
 */
function keptPrefix(
  previous: readonly ActivatedRoute[],
  levels: readonly LevelMatch[],
): readonly ActivatedRoute[] {
  const kept: ActivatedRoute[] = [];
  for (const [index, level] of levels.entries()) {
    const candidate = previous[index];
    if (candidate === undefined || !sameLevel(candidate, level)) {
      break;
    }
    kept.push(candidate);
  }
  return kept;
}

/**
 * Whether an activated route is still the level it was made for.
 * @param activated
 * @param level
 * @returns True when the activated route is still the level it was made for.
 */
function sameLevel(activated: ActivatedRoute, level: LevelMatch): boolean {
  return activated.route === level.route
    && sameParams(activated.params, level.params)
    && sameSegments(activated.segments, level.segments);
}

/**
 *
 * @param a
 * @param b
 * @param a The first params.
 * @param b The second params.
 * @returns True when both hold the same keys and values.
 */
function sameParams(a: RouteParams, b: RouteParams): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

/**
 *
 * @param a
 * @param b
 * @param a The first segments.
 * @param b The second segments.
 * @returns True when they are the same, in order.
 */
function sameSegments(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((segment, index) => segment === b[index]);
}

/**
 * Whether a navigation event is the commit of a navigation: a DONE event.
 *
 * @param event The event the router published.
 * @returns true for a DONE event.
 */
function isDone(event: NavigationEvent): event is NavigationDone {
  return event.type === "DONE";
}

/**
 * The history item of a committed navigation: its id and destination, without the trace or the
 * matched routes, which the history does not keep.
 *
 * @param done The committed navigation.
 * @returns The history item.
 */
function historyItemOf(done: Done): HistoryItem {
  return { id: done.navigation.id, destination: done.navigation.destination };
}
