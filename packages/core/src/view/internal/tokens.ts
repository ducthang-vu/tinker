// Injection tokens for the view layer's swappable pieces. Renderer and
// TemplateParser are interfaces (no runtime value), so they need tokens.
// The engine provides browser defaults; any of them can be replaced with a
// provider, e.g. `provide(RENDERER, { useClass: ServerRenderer })`.

import type { TimerScheduler } from "@tinker/functional";
import { InjectionToken } from "../../di/index.ts";
import { isDevBuild } from "../../utils/dev-build.ts";
import type { Class } from "../../utils/types.ts";
import type { Renderer } from "./renderer.ts";
import type { TickScheduler } from "./runtime/tick-scheduler.ts";
import type { TemplateParser } from "./template/parser.ts";

/**
 * Whether the app runs in development mode. The compiler plugin (tinkerCompiler) defines
 * `globalThis.__TINKER_DEV__` at build time; without it, the app is not in development mode.
 */
export const DEV_MODE = new InjectionToken<boolean>("DEV_MODE");
export const BUILD_DEV_MODE: boolean = isDevBuild();

/** Where development-mode warnings go (default: console.warn). */
export const DEV_WARNING = new InjectionToken<(message: string) => void>("DEV_WARNING");

/** The document the app runs in (default: the global one). */
export const DOCUMENT = new InjectionToken<Document>("DOCUMENT");

/** The window the app runs in (default: the global one). Absent where there is none (a server). */
export const WINDOW = new InjectionToken<Window>("WINDOW");

/** Builds the DOM (default: a DomRenderer on DOCUMENT). */
export const RENDERER = new InjectionToken<Renderer>("RENDERER");

/** When a tick runs (default: in a microtask, before the next paint, FrameTickScheduler). */
export const TICK_SCHEDULER = new InjectionToken<TickScheduler>("TICK_SCHEDULER");

/**
 * What timed work waits with (default: `defaultTimerScheduler`, which waits with `setTimeout`).
 * Code that waits injects it and passes it to `delay` and `timeout`, so a test can provide
 * `virtualTimers()` from `@tinker/functional/testing` and move the clock by hand.
 */
export const TIMER_SCHEDULER = new InjectionToken<TimerScheduler>("TIMER_SCHEDULER");

/** Turns templates into syntax trees (default: the browser's parser on DOCUMENT). */
export const TEMPLATE_PARSER = new InjectionToken<TemplateParser>("TEMPLATE_PARSER");

/**
 * Classes that templates use in place of an imported class: an import found as a key is
 * replaced by its value, with that value's metadata. Empty by default.
 * @privateAPI For the testing helpers only (mocks). Do not use it in an app, unless you
 * accept that it may change without notice.
 */
export const CLASS_REPLACEMENTS = new InjectionToken<ReadonlyMap<Class<object>, Class<object>>>(
  "CLASS_REPLACEMENTS",
);
