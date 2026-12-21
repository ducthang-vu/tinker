// bootstrap: start an application. The only way to create the root component
// of an app; the engine behind it is internal.
//
//   const app = bootstrap(AppComponent, { host: document.querySelector("app")! });
//
// bootstrap is the edge of the app: it throws when the root cannot start, since there is nothing
// else a caller could do with the error.
//   app.root.instance;   // the root component
//   app.destroy();       // destroys the app and everything it owns
//
// A page a server rendered (its host marked SERVER_RENDERED) is hydrated: the first render adopts
// the server's nodes (#432). When the browser's render does not match the server's, the app is
// destroyed, the server's page put back, and the app rendered again and swapped in
// (render-and-swap); development mode warns, naming the node. The page ends up right either way.

import { inject, provide, type Provider } from "../di/index.ts";
import { DEV_MODE, DEV_WARNING, DOCUMENT, RENDERER, TICK_SCHEDULER, TIMER_SCHEDULER } from "./internal/tokens.ts";
import { DomRenderer } from "./internal/renderer.ts";
import { HYDRATION, Hydration } from "./internal/hydration.ts";
import { HydratingRenderer } from "./internal/hydrating-renderer.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { TransferState } from "./transfer-state.ts";
import { hideServerRender, SERVER_RENDERED, SWAP_TIMEOUT, whenSettled } from "./server-swap.ts";
import type { Class } from "../utils/types.ts";
import type { ComponentRef } from "./internal/component-ref.ts";
import { Engine } from "./internal/engine.ts";
import { setDevWarningSink } from "../utils/dev-warning.ts";
import { type Either, flatMap, map, use, valueOrThrow } from "@tinker/functional";

/** What `bootstrap` takes besides the root component. Both are optional. */
export interface BootstrapOptions {
  /** The element the root renders into. Without it, the page element matching its selector. */
  readonly host?: Element;
  /** Providers for the app, as for a component's `providers` but app-wide. */
  readonly providers?: readonly Provider[];
  /** Receives each development-mode warning (default: console.warn). Only in development mode. */
  readonly onWarning?: (message: string) => void;
}

/** A started application: its root component, and how to destroy it. */
export interface AppRef<T extends object> {
  /** The root component of the app. */
  readonly root: ComponentRef<T>;
  /** Destroy the app: its root component, and everything it owns. Calling it again does nothing. */
  destroy(): void;
}

/** The running app `bootstrap` returns, as an AppRef. Not exported: apps see only the interface. */
class RunningApp<T extends object> implements AppRef<T> {
  private destroyed = false;

  /**
   * @param current The root component.
   * @param engine The engine the app runs in, destroyed with it.
   * @param restoreSink Puts back the warning sink the app replaced, when it is destroyed.
   */
  constructor(
    private current: ComponentRef<T>,
    private engine: Engine,
    private readonly restoreSink: () => void,
  ) {}

  get root(): ComponentRef<T> {
    return this.current;
  }

  /** Whether `destroy` has been called. */
  get isDestroyed(): boolean {
    return this.destroyed;
  }

  /** The engine the app runs in now. */
  get runningEngine(): Engine {
    return this.engine;
  }

  /**
   * Runs the app on `engine` from now on, with `root`: its first engine is destroyed. A failed
   * hydration starts the app again this way.
   *
   * @param root The new root component.
   * @param engine Its engine.
   */
  replace(root: ComponentRef<T>, engine: Engine): void {
    this.current = root;
    this.engine = engine;
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.engine.destroy();
    this.restoreSink();
  }
}

/**
 * The app's providers, with `onWarning` as the sink of development warnings when it is given.
 *
 * @param options The bootstrap options.
 * @returns The providers the engine starts with.
 */
function providersOf(options: BootstrapOptions): readonly Provider[] | undefined {
  if (options.onWarning === undefined) {
    return options.providers;
  }
  return [...(options.providers ?? []), provide(DEV_WARNING, { useValue: options.onWarning })];
}

/**
 * What follows the app's first render once it has settled: what a server render handed over is
 * dropped, so later loads go to their source, and the app takes the place of the server's page.
 * The swap is made past SWAP_TIMEOUT too, for an app whose work never ends.
 *
 * @param engine The app's engine.
 * @param reveal Shows the app in place of the server's page, when a server rendered it.
 */
function settleFirstRender(engine: Engine, reveal: (() => void) | undefined): void {
  const transfer = engine.get(TransferState);
  const timer = reveal === undefined
    ? undefined
    : engine.get(TIMER_SCHEDULER)
        .schedule(SWAP_TIMEOUT, reveal);
  whenSettled(engine.get(PendingTasks), engine.get(TICK_SCHEDULER), () => {
    transfer.clear();
    timer?.();
    reveal?.();
  });
}

/**
 * The providers that let the app hydrate a server's page: its hydration, and the renderer that
 * leaves the nodes it adopts where they are. They come after the app's own, so an app's renderer
 * wins (and its page is swapped, not hydrated).
 *
 * @param hydration The app's hydration.
 * @returns The providers.
 */
function hydrationProviders(hydration: Hydration): readonly Provider[] {
  return [
    provide(HYDRATION, { useValue: hydration }),
    provide(RENDERER, {
      useFactory: () => new HydratingRenderer(new DomRenderer(inject(DOCUMENT)), hydration),
    }),
  ];
}

/**
 * Starts `type` into `host` with render-and-swap: the server's page, if any, stays on screen
 * while the app renders hidden, and the app takes its place once it has settled.
 *
 * @param engine The app's engine.
 * @param type The root component.
 * @param host The root's host element.
 * @returns The root component, or the error that stopped it.
 */
function renderAndSwap<T extends object>(
  engine: Engine,
  type: Class<T>,
  host: Element,
): Either<ComponentRef<T>, Error> {
  const reveal = hideServerRender(host);
  return map(engine.bootstrap(type, host), (ref) => {
    settleFirstRender(engine, reveal);
    return ref;
  });
}

/** What a hydration needs to start the app again, if it fails. */
interface Restart<T extends object> {
  readonly type: Class<T>;
  readonly options: BootstrapOptions;
  readonly host: Element;
  /** The server's page, as it was before the hydration. */
  readonly page: Node;
  readonly app: () => RunningApp<T> | undefined;
}

/**
 * Starts `type` into `host` by hydrating the server's page in it. The hydration ends once the
 * first render has settled (or past SWAP_TIMEOUT); if it failed, the app starts again with
 * render-and-swap (see `restart`).
 *
 * @param engine The app's engine.
 * @param hydration The app's hydration.
 * @param restart What a restart needs.
 * @returns The root component, or the error that stopped it.
 */
function hydrate<T extends object>(
  engine: Engine,
  hydration: Hydration,
  restart: Restart<T>,
): Either<ComponentRef<T>, Error> {
  // Called once (a hydration fails once), and not in the middle of a render: the app is replaced
  // once the current task is done.
  const failed = (reason: string): void => {
    setTimeout(() => startAgain(reason, restart), 0);
  };
  // A block that differs is rendered again on its own; development mode says which.
  const rebuilt = (reason: string): void => {
    if (engine.get(DEV_MODE)) {
      engine.get(DEV_WARNING)(`Hydration rendered a block again: ${reason}. The rest of the page `
        + "keeps the server's nodes: make the server and the browser render the same page.");
    }
  };
  restart.host.removeAttribute(SERVER_RENDERED);
  hydration.start(restart.host, failed, rebuilt);
  return map(engine.bootstrap(restart.type, restart.host), (ref) => {
    const transfer = engine.get(TransferState);
    let ended = false;
    const end = (): void => {
      if (ended) {
        return;
      }
      ended = true;
      timer();
      if (hydration.finish() === undefined) {
        transfer.clear();
      }
    };
    const timer = engine.get(TIMER_SCHEDULER)
      .schedule(SWAP_TIMEOUT, end);
    whenSettled(engine.get(PendingTasks), engine.get(TICK_SCHEDULER), end);
    return ref;
  });
}

/**
 * Starts the app again after its hydration failed: the app is destroyed, the server's page put
 * back, and the app rendered again with render-and-swap. Development mode warns, with the reason.
 *
 * @param reason Why the hydration failed: the node that did not match.
 * @param restart What the restart needs.
 */
function startAgain<T extends object>(reason: string, restart: Restart<T>): void {
  const app = restart.app();
  if (app === undefined || app.isDestroyed) {
    return;
  }
  const failed = app.runningEngine;
  if (failed.get(DEV_MODE)) {
    failed.get(DEV_WARNING)(`Hydration failed: ${reason}. The page is rendered again in the `
      + "browser, and swapped in: make the server and the browser render the same page.");
  }
  failed.destroy();
  restart.host.replaceChildren(...[...restart.page.childNodes]);
  restart.host.setAttribute(SERVER_RENDERED, "");
  const engine = Engine.create({ providers: providersOf(restart.options) });
  const root = valueOrThrow(renderAndSwap(engine, restart.type, restart.host));
  app.replace(root, engine);
}

/**
 * Start the application whose root component is `type`.
 *
 * @param type The root component.
 * @param options The host element and the app's providers.
 * @returns The started app.
 * @throws The error that stopped the root from starting, such as a missing provider.
 */
export function bootstrap<T extends object>(
  type: Class<T>,
  options: BootstrapOptions = {},
): AppRef<T> {
  const hydration = new Hydration();
  const engine = Engine.create({
    providers: [...(providersOf(options) ?? []), ...hydrationProviders(hydration)],
  });
  // A signal's warning goes where the view's does: to onWarning, or to console.warn.
  const restoreSink = setDevWarningSink(options.onWarning ?? ((message) => console.warn(message)));
  let app: RunningApp<T> | undefined;
  const started = flatMap(engine.lookUp(type, options.host), (host) =>
    host.hasAttribute(SERVER_RENDERED) && engine.get(RENDERER) instanceof HydratingRenderer
      ? hydrate(engine, hydration, {
          type,
          options,
          host,
          page: host.cloneNode(true),
          app: () => app,
        })
      : renderAndSwap(engine, type, host));
  // A root that cannot start leaves no engine, and no sink, behind.
  use(started, {
    Left: () => {
      engine.destroy();
      restoreSink();
    },
    Right: () => undefined,
  });
  app = valueOrThrow(map(started, (ref) => new RunningApp(ref, engine, restoreSink)));
  return app;
}
