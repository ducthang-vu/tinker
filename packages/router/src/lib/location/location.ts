// The router's view of the browser location: the URL and the state of the current history
// entry, as signals. `go` and `replace` change the browser and this view together. A back or
// forward move does not change the view: it is announced to `onPop` listeners, and the router
// decides whether the entry is committed, or restored with `replace`.

import { computed, DEV_MODE, DEV_WARNING, DOCUMENT, inject, Injectable, type OnDestroy, type ReadonlySignal, signal } from "@tinker/core";
import { appBase, baseFolderWarning, BrowserPlatformLocation, PLATFORM_LOCATION } from "./platform-location.ts";

interface Entry {
  readonly url: string;
  readonly state: unknown;
  /** The key of the entry: the same for an entry for its whole life, so the router can find it. */
  readonly key: string;
}

/**
 * What the browser stores as the state of an entry the router made: the app's state, with the key
 * of the entry. The app never sees the wrapper: `Location.state` gives the app's own state.
 */
interface Wrapped {
  readonly tinkerEntry: { readonly key: string; readonly state: unknown };
}

/**
 * A new key for an entry. It must not repeat across page loads, since the browser keeps entries
 * from earlier visits.
 *
 * @returns A new key.
 */
function newKey(): string {
  return Math.random()
    .toString(36)
    .slice(2) + Date.now()
    .toString(36);
}

@Injectable()
/** The router's view of the browser location: its URL and state, as signals. */
export class Location implements OnDestroy {
  private readonly platform = inject(PLATFORM_LOCATION);
  private readonly entry = signal<Entry>(this.read());
  private readonly stopListening: () => void;
  private readonly popListeners = new Set<(url: string, state: unknown) => void>();

  /**
   * The path, query and hash of the current entry, relative to the app: the folder the app is
   * served under is not in it. The browser's own URL, with that folder, is `buildBrowserUrl`.
   *
   * @example
   * ```ts
   * location.url();                       // "/todos/7", served from "/tinker/"
   * location.buildBrowserUrl("/todos/7"); // "/tinker/todos/7"
   * ```
   */
  readonly url: ReadonlySignal<string> = computed(() => this.entry().url);
  /** The state of the current entry, `null` when it was given none. */
  readonly state: ReadonlySignal<unknown> = computed(() => this.entry().state);
  /** The key of the current entry. A back or forward move gives the key of the entry landed on. */
  readonly key: ReadonlySignal<string> = computed(() => this.entry().key);

  constructor() {
    // In development, a page whose <base> is not the build's folder is warned about once.
    const dev = inject(DEV_MODE, { optional: true }) === true;
    if (dev && this.platform instanceof BrowserPlatformLocation) {
      const page = inject(DOCUMENT);
      const warning = baseFolderWarning(
        (globalThis as { __TINKER_BASE__?: unknown }).__TINKER_BASE__,
        appBase(page),
        page.querySelector("base") !== null,
      );
      if (warning !== undefined) {
        // Without an engine, such as in a test, the warning goes to console.warn.
        const sink = inject(DEV_WARNING, { optional: true })
          ?? ((message: string) => console.warn(message));
        sink(warning);
      }
    }
    // The entry the app starts on may be one the router did not make. It is wrapped once, so it has
    // a key that stays the same, and a back move to it can find the scroll saved for it.
    if (!isWrapped(this.platform.state())) {
      this.platform.replace(this.platform.url(), wrap(newKey(), this.platform.state()));
      this.entry.set(this.read());
    }
    this.stopListening = this.platform.onPop(() => {
      const entry = this.read();
      for (const listener of this.popListeners) {
        listener(entry.url, entry.state);
      }
    });
  }

  /**
   * The URL a browser needs for an app path: the app's folder is added when it is served under one.
   *
   * @param path The app-relative path, such as `"/todos/7"`.
   * @returns The browser's URL for the path.
   */
  buildBrowserUrl(path: string): string {
    return this.platform.href?.(path) ?? path;
  }

  /**
   * Calls `listener` with the URL and state the browser moved to, when the user goes back or
   * forward. The view does not change until the listener calls `go` or `replace`.
   *
   * @param listener Called with the URL and the state of the entry the browser moved to.
   * @returns The function that stops the listener.
   */
  onPop(listener: (url: string, state: unknown) => void): () => void {
    this.popListeners.add(listener);
    return () => {
      this.popListeners.delete(listener);
    };
  }

  /**
   * Go to `url` as a new entry, with `state`.
   * @param url
   * @param state
   * @param url The URL to go to.
   * @param state The state of the new entry.
   */
  go(url: string, state: unknown = null): void {
    this.platform.push(url, wrap(newKey(), state));
    this.entry.set(this.read());
  }

  /**
   * Replace the current entry with `url`, with `state`.
   * @param url
   * @param state
     * @param url The URL to replace the current entry with.
     * @param state The state of the entry.
   */
  replace(url: string, state: unknown = null): void {
    // The entry replaced is the browser's current one: after a back or forward move it is the entry
    // landed on, whose key is in the browser's state, not the one the view still holds.
    this.platform.replace(url, wrap(this.read().key, state));
    /**
     * Reads the browser's current entry, as the router keeps it.
     */
    this.entry.set(this.read());
  }

  /** Stop listening to the browser, when the injector is destroyed. */
  onDestroy(): void {
    this.stopListening();
  }

  /**
   *
   * @returns The URL and state of the browser's current entry.
   */
  private read(): Entry {
    const stored = this.platform.state();
    if (isWrapped(stored)) {
      const { key, state } = stored.tinkerEntry;
      return { url: this.platform.url(), state, key };
    }
    return { url: this.platform.url(), state: stored, key: newKey() };
  }
}

/**
 * The state the browser stores for an entry: the app's state, with the key of the entry.
 *
 * @param key The key of the entry.
 * @param state The app's state.
 * @returns The wrapped state.
 */
function wrap(key: string, state: unknown): Wrapped {
  return { tinkerEntry: { key, state } };
}

/**
 * Whether a stored state is one the router wrapped.
 *
 * @param stored The state the browser stores.
 * @returns true when the state was wrapped by `wrap`.
 */
function isWrapped(stored: unknown): stored is Wrapped {
  return typeof stored === "object" && stored !== null && "tinkerEntry" in stored;
}
