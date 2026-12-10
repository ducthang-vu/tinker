// bootstrap: start an application. The only way to create the root component
// of an app; the engine behind it is internal.
//
//   const app = bootstrap(AppComponent, { host: document.querySelector("app")! });
//
// bootstrap is the edge of the app: it throws when the root cannot start, since there is nothing
// else a caller could do with the error.
//   app.root.instance;   // the root component
//   app.destroy();       // destroys the app and everything it owns

import { provide, type Provider } from "../di/index.ts";
import { DEV_WARNING, TICK_SCHEDULER } from "./internal/tokens.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { clearWhenSettled, TransferState } from "./transfer-state.ts";
import type { Class } from "../utils/types.ts";
import type { ComponentRef } from "./internal/component-ref.ts";
import { Engine } from "./internal/engine.ts";
import { setDevWarningSink } from "../utils/dev-warning.ts";
import { map, use, valueOrThrow } from "@tinker/functional";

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
  /**
   * @param root The root component.
   * @param engine The engine the app runs in, destroyed with it.
   * @param restoreSink Puts back the warning sink the app replaced, when it is destroyed.
   */
  constructor(
    readonly root: ComponentRef<T>,
    private readonly engine: Engine,
    private readonly restoreSink: () => void,
  ) {}

  destroy(): void {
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
  const engine = Engine.create({ providers: providersOf(options) });
  // A signal's warning goes where the view's does: to onWarning, or to console.warn.
  const restoreSink = setDevWarningSink(options.onWarning ?? ((message) => console.warn(message)));
  const started = engine.bootstrap(type, options.host);
  // A root that cannot start leaves no engine, and no sink, behind.
  use(started, {
    Left: () => {
      engine.destroy();
      restoreSink();
    },
    // What a server render handed over is for the first render only: later loads go to their
    // source.
    Right: () => clearWhenSettled(
      engine.get(TransferState),
      engine.get(PendingTasks),
      engine.get(TICK_SCHEDULER),
    ),
  });
  return valueOrThrow(map(started, (ref) => new RunningApp(ref, engine, restoreSink)));
}
