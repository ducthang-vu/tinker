// The one place the router touches the browser's location and history. The router talks to this
// interface; the browser implementation below is the default, a server provides the server one,
// and a test provides a fake.
//
// The browser implementation reads the folder the app is served under from the page's <base>
// element, which the build writes: "/" when there is none, "/tinker/" for a project site. The app's
// routes are then "/" and "/api" wherever it is served.

import { DOCUMENT, Injectable, inject, InjectionToken, WINDOW } from "@tinker/core";

/** The browser's location and history, behind an interface so tests can replace it. */
export interface PlatformLocation {
  /** The current path, query and hash, e.g. `"/todos/7?tab=done#top"`. */
  url(): string;
  /** The state of the current history entry. */
  state(): unknown;
  /** Add a history entry for `url`, with `state`. Does not fire `popstate`. */
  push(url: string, state: unknown): void;
  /** Replace the current history entry with `url` and `state`. */
  replace(url: string, state: unknown): void;
  /** Call `listener` when the user goes back or forward. Returns the function that stops it. */
  onPop(listener: () => void): () => void;
  /**
   * The `href` a link to the app's `path` gets in the page, in the browser's form: for an app
   * served under a folder, the folder is added. Optional: without it, the path is the href.
   */
  href?(path: string): string;
}

/** The platform location, a token so a test can replace the browser. */
export const PLATFORM_LOCATION = new InjectionToken<PlatformLocation>("PLATFORM_LOCATION");

/**
 * The folder the app is served under, from the page's `<base>` element, ending in "/": "/" when
 * the page has none.
 *
 * @param page The document of the page, which holds the `<base>` element.
 * @returns The path of the base, such as "/" or "/tinker/".
 */
export function appBase(page: Document): string {
  const base = page.querySelector("base");
  if (base === null) {
    return "/";
  }
  // A browser gives the resolved href. A server DOM (linkedom) has no href property, only the
  // attribute, which is resolved here; only the path is kept, so the origin does not matter.
  const href = typeof base.href === "string" ? base.href : base.getAttribute("href") ?? "/";
  const { pathname } = new URL(href, "http://localhost/");
  return pathname.endsWith("/") ? pathname : `${pathname}/`;
}

/**
 * The app's path for a browser `url` under `base` (which ends in "/"): "/tinker/api" is "/api".
 *
 * @param base The folder the app is served under.
 * @param url The browser's path, query and hash.
 * @returns The path as the app sees it.
 */
export function toAppPath(base: string, url: string): string {
  const root = base.slice(0, -1);
  if (url === root) {
    return "/";
  }
  return url.startsWith(base) ? url.slice(root.length) : url;
}

/**
 * The browser's path for an app `path` under `base`: "/api" is "/tinker/api".
 *
 * @param base The folder the app is served under.
 * @param path The app's path.
 * @returns The path in the browser.
 */
export function toBrowserPath(base: string, path: string): string {
  return `${base.slice(0, -1)}${path}`;
}

/**
 * The warning for a page whose `<base>` does not give the folder the build serves the app under:
 * the app's links and history would then point at another folder (the host root, without one).
 *
 * @param buildBase The folder the build serves the app under (Vite's base), when it is known: an
 *   absolute one ("/tinker/"); a relative one ("./") is not checked.
 * @param pageBase The folder the page's `<base>` gives, `appBase()`: "/" when it has none.
 * @param hasBase Whether the page has a `<base>` element.
 * @returns The warning, or undefined when the two agree.
 */
export function baseFolderWarning(
  buildBase: unknown,
  pageBase: string,
  hasBase: boolean,
): string | undefined {
  if (typeof buildBase !== "string" || !buildBase.startsWith("/")) {
    return undefined;
  }
  const folder = buildBase.endsWith("/") ? buildBase : `${buildBase}/`;
  if (folder === pageBase) {
    return undefined;
  }
  const found = hasBase ? `its <base> gives "${pageBase}"` : "it has no <base> element";
  return `The build serves the app under "${folder}", but ${found}, so the app's links and history `
    + `point at another folder. Put <base href="${folder}" /> first in the page's <head> `
    + "(tinkerConfig() does it).";
}

@Injectable()
/** The browser's own location and history, under the folder the app is served from. */
export class BrowserPlatformLocation implements PlatformLocation {
  private readonly win = inject(WINDOW);
  private readonly page = inject(DOCUMENT);

  /**
   * The current path, query and hash, as the app sees them.
   *
   * @returns The app's path, such as "/todos/7?tab=done#top".
   */
  url(): string {
    return toAppPath(
      this.base(),
      `${this.win.location.pathname}${this.win.location.search}${this.win.location.hash}`,
    );
  }

  /**
   * The state of the current history entry.
   *
   * @returns The state the history holds.
   */
  state(): unknown {
    return this.win.history.state;
  }

  /**
   * Adds a history entry for `url`, with `state`.
   *
   * @param url The app's path.
   * @param state The state of the entry.
   */
  push(url: string, state: unknown): void {
    this.win.history.pushState(state, "", toBrowserPath(this.base(), url));
  }

  /**
   * Replaces the current history entry with `url` and `state`.
   *
   * @param url The app's path.
   * @param state The state of the entry.
   */
  replace(url: string, state: unknown): void {
    this.win.history.replaceState(state, "", toBrowserPath(this.base(), url));
  }

  /**
   * Calls `listener` when the user goes back or forward.
   *
   * @param listener What to call.
   * @returns The function that stops it.
   */
  onPop(listener: () => void): () => void {
    this.win.addEventListener("popstate", listener);
    return () => this.win.removeEventListener("popstate", listener);
  }

  /**
   * The `href` of a link to the app's `path`, with the folder the app is served under.
   *
   * @param path The app's path.
   * @returns The href in the browser.
   */
  href(path: string): string {
    return toBrowserPath(this.base(), path);
  }

  /**
   * The folder the app is served under, read from the page.
   *
   * @returns The base path, such as "/" or "/tinker/".
   */
  private base(): string {
    return appBase(this.page);
  }
}

/**
 * The URL of the request a server answers, for ServerPlatformLocation: its path and query, such as
 * "/tinker/todos/7?tab=done", or the whole URL. The server provides it per request.
 */
export const REQUEST_URL = new InjectionToken<string>("REQUEST_URL");

@Injectable()
/**
 * The location on a server: the request's URL, held in memory. There is no history to go back
 * in, so navigations only move the URL, and `redirect()` tells the server where the app moved to,
 * for it to answer with a redirect. The folder the app is served under is read from the page's
 * `<base>`, as in the browser.
 */
export class ServerPlatformLocation implements PlatformLocation {
  private readonly page = inject(DOCUMENT, { optional: true });
  private readonly requested: string;
  private current: string;
  private currentState: unknown = null;

  /** The location at the URL of the request (REQUEST_URL). */
  constructor() {
    const { pathname, search } = new URL(inject(REQUEST_URL), "http://localhost/");
    this.requested = toAppPath(this.base(), `${pathname}${search}`);
    this.current = this.requested;
  }

  /**
   * The current path and query, as the app sees them.
   *
   * @returns The app's path, such as "/todos/7?tab=done".
   */
  url(): string {
    return this.current;
  }

  /**
   * The state of the current entry.
   *
   * @returns The state, or `null` when none is set.
   */
  state(): unknown {
    return this.currentState;
  }

  /**
   * Moves to `url`, with `state`. A server keeps no history, so this is the same as `replace`.
   *
   * @param url The app's path.
   * @param state The state of the entry.
   */
  push(url: string, state: unknown): void {
    this.replace(url, state);
  }

  /**
   * Moves to `url`, with `state`.
   *
   * @param url The app's path.
   * @param state The state of the entry.
   */
  replace(url: string, state: unknown): void {
    this.current = url;
    this.currentState = state;
  }

  /**
   * Nothing goes back or forward on a server, so the listener is never called.
   *
   * @returns The function that stops listening, which has nothing to stop.
   */
  onPop(): () => void {
    return () => undefined;
  }

  /**
   * The `href` of a link to the app's `path`, with the folder the app is served under.
   *
   * @param path The app's path.
   * @returns The href in the browser.
   */
  href(path: string): string {
    return toBrowserPath(this.base(), path);
  }

  /**
   * Where the app moved to while it rendered, for the server to redirect the browser there.
   *
   * @returns The browser's path, such as "/tinker/login", or `undefined` when the app stayed at
   *   the request's URL.
   */
  redirect(): string | undefined {
    return this.current === this.requested ? undefined : toBrowserPath(this.base(), this.current);
  }

  /**
   * The folder the app is served under, read from the page: "/" without one.
   *
   * @returns The base path, such as "/" or "/tinker/".
   */
  private base(): string {
    return this.page ? appBase(this.page) : "/";
  }
}
