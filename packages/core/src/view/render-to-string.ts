// renderToString: render an application to HTML, on a server. The server gives the document to
// render into, built per request (a server DOM such as linkedom, parsed from the app's page), and
// the request's providers: REQUEST_URL and the server location for the router, PAGE_COOKIES for
// HTTP. The root renders into the page element that matches its selector, as with bootstrap.
//
//   const { html, status, headers } = await renderToString(AppComponent, { document, providers });
//
// It waits for the app's pending work (PendingTasks), such as a data request or the router's
// navigation, before it reads the HTML, so the page holds the data and not its loading state. Past
// the timeout, the page is read as it is, and development mode warns about it. The status and the
// headers are what the app set on ServerResponse while it rendered. The values the app handed over
// (TransferState) are written into the page as one JSON script, for the browser's first render.

import { inject, provide, type Provider } from "../di/index.ts";
import { DEV_MODE, DEV_WARNING, DOCUMENT, RENDERER, TICK_SCHEDULER, TIMER_SCHEDULER } from "./internal/tokens.ts";
import { DomRenderer } from "./internal/renderer.ts";
import { ServerMarksRenderer } from "./internal/server-marks-renderer.ts";
import type { TickScheduler } from "./internal/runtime/tick-scheduler.ts";
import type { Class } from "../utils/types.ts";
import { Engine } from "./internal/engine.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { ServerResponse } from "./server-response.ts";
import { TRANSFER_STATE_ID, TransferState } from "./transfer-state.ts";
import { SERVER_RENDERED } from "./server-swap.ts";
import { HYDRATION_MARKERS, markTexts } from "./hydration-markers.ts";
import { type Cancel, type TimerScheduler, valueOrThrow } from "@tinker/functional";

/** How long renderToString waits for pending work by default, in milliseconds. */
const DEFAULT_TIMEOUT = 10_000;

/**
 * The ticks of a render on a server: queued, and run by `settle`, which renders the page anyway.
 * A tick that ran on its own timer would throw an app's error outside the render, where nothing
 * catches it and the server stops; run here, the error rejects the render. An error in a view
 * never gets here: its component's boundary reports it (see ViewBoundary).
 */
class QueuedTicks implements TickScheduler {
  private readonly queue: (() => void)[] = [];

  schedule(run: () => void): void {
    this.queue.push(run);
  }

  /** Runs the queued ticks, and the ticks they queue. */
  run(): void {
    this.queue.splice(0)
      .forEach((tick) => tick());
  }
}

/** What `renderToString` takes besides the root component. */
export interface RenderToStringOptions {
  /** The document to render into: the server's, built for this request. */
  readonly document: Document;
  /** Providers for the app and the request, as for `bootstrap`. */
  readonly providers?: readonly Provider[];
  /** How long to wait for pending work, in milliseconds: 10 seconds by default. */
  readonly timeout?: number;
}

/** What `renderToString` gives: the page, and the status and headers to send it with. */
export interface RenderResult {
  /** The document's HTML, with its doctype. */
  readonly html: string;
  /** The status the app set on ServerResponse: 200 unless it set another. */
  readonly status: number;
  /** The headers the app set on ServerResponse. */
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * Render the application whose root component is `type` into `options.document`, wait for its
 * pending work, and return the document as HTML. The app is destroyed once the HTML is read.
 *
 * @param type The root component.
 * @param options The document to render into, the app's providers, and the timeout.
 * @returns The HTML, and the status and headers the app set.
 * @throws The error that stopped the render: a missing host element, or an error the app threw
 *   while it rendered. The app is destroyed either way.
 */
export async function renderToString<T extends object>(
  type: Class<T>,
  options: RenderToStringOptions,
): Promise<RenderResult> {
  const response = new ServerResponse();
  const transfer = TransferState.recording();
  const ticks = new QueuedTicks();
  const engine = Engine.create({
    providers: [
      provide(TICK_SCHEDULER, { useValue: ticks }),
      provide(DOCUMENT, { useValue: options.document }),
      provide(ServerResponse, { useValue: response }),
      provide(TransferState, { useValue: transfer }),
      provide(HYDRATION_MARKERS, { useValue: true }),
      ...(options.providers ?? []),
      // After the app's own: an app's renderer wins, and its page is swapped, not hydrated.
      provide(RENDERER, {
        useFactory: () => new ServerMarksRenderer(new DomRenderer(inject(DOCUMENT))),
      }),
    ],
  });
  // The app is destroyed however the render ends: a render that throws leaves no tick or timer
  // running, which would throw later, outside any request, and stop the server.
  try {
    // The browser's bootstrap finds the mark, and swaps this page for the running app.
    const host = valueOrThrow(engine.bootstrap(type)).host.nativeElement;
    host.setAttribute(SERVER_RENDERED, "");
    const timeout = options.timeout ?? DEFAULT_TIMEOUT;
    const render = (): void => {
      ticks.run();
      engine.flush();
    };
    const settled = await settleWithin(
      render,
      engine.get(PendingTasks),
      engine.get(TIMER_SCHEDULER),
      timeout,
    );
    if (!settled && engine.get(DEV_MODE)) {
      engine.get(DEV_WARNING)(`renderToString: work was still pending after ${timeout} ms, so the `
        + "page is rendered as it was. Raise the timeout, or find the request that does not end.");
    }
    // What the HTML would lose and hydration needs: where each region starts, adjacent and empty
    // texts (#432).
    const renderer = engine.get(RENDERER);
    if (renderer instanceof ServerMarksRenderer) {
      renderer.markRegions(host);
    }
    markTexts(host);
    writeTransferState(options.document, transfer);
    const html = htmlOf(options.document);
    return { html, status: response.status(), headers: response.headers() };
  } finally {
    engine.destroy();
  }
}

/** A time limit on a scheduler: it passes once its time is up, and stops when the render ends. */
interface TimeLimit {
  /** Whether the limit has passed. */
  passed(): boolean;
  /** Resolves when `idle` resolves, or when the limit passes: whichever is first. */
  waitFor(idle: Promise<void>): Promise<void>;
  /** Stops the limit: it does not pass after this. */
  cancel: Cancel;
}

/**
 * Starts a limit of `ms` milliseconds on `timers`, so a test that provides virtual timers moves it.
 *
 * @param timers What the limit waits with: the app's TIMER_SCHEDULER.
 * @param ms How long the limit lasts, in milliseconds.
 * @returns The limit.
 */
function timeLimit(timers: TimerScheduler, ms: number): TimeLimit {
  let passed = false;
  const wakers: (() => void)[] = [];
  const cancel = timers.schedule(ms, () => {
    passed = true;
    wakers.splice(0)
      .forEach((wake) => wake());
  });
  return {
    passed: () => passed,
    waitFor: (idle) => new Promise((resolve) => {
      wakers.push(() => resolve());
      void idle.then(() => resolve());
    }),
    cancel,
  };
}

/**
 * Runs change detection until no work is pending, or `timeout` milliseconds pass on `timers`.
 *
 * @param render Renders the page: the queued ticks, then change detection.
 * @param pending The app's pending tasks.
 * @param timers What the timeout waits with: the app's TIMER_SCHEDULER.
 * @param timeout How long to wait, in milliseconds.
 * @returns `true` when the app settled, `false` when the timeout passed first.
 */
async function settleWithin(
  render: () => void,
  pending: PendingTasks,
  timers: TimerScheduler,
  timeout: number,
): Promise<boolean> {
  const limit = timeLimit(timers, timeout);
  try {
    return await settle(render, pending, limit);
  } finally {
    limit.cancel();
  }
}

/**
 * Runs change detection until no work is pending, or the limit passes. Work that ends can start
 * more (a resource that reads loaded data), so the check is made again after each render.
 *
 * @param render Renders the page: the queued ticks, then change detection.
 * @param pending The app's pending tasks.
 * @param limit The time the wait may take.
 * @returns `true` when the app settled, `false` when the limit passed first.
 */
async function settle(
  render: () => void,
  pending: PendingTasks,
  limit: TimeLimit,
): Promise<boolean> {
  render();
  // A task ends before the code waiting on it runs (a resource sets its value a few promise steps
  // later): one turn of the event loop lets that code run before the page is rendered.
  await nextTurn();
  render();
  if (pending.idle()) {
    return true;
  }
  if (limit.passed()) {
    return false;
  }
  await limit.waitFor(pending.whenIdle());
  return settle(render, pending, limit);
}

/**
 * Waits for one turn of the event loop.
 *
 * @returns A promise that resolves on the next turn.
 */
function nextTurn(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Writes the values the app handed over into `page`, as one JSON script at the end of the body,
 * for the browser's first render. Nothing is written when there are none.
 *
 * @param page The document.
 * @param transfer The values the app set while it rendered.
 */
function writeTransferState(page: Document, transfer: TransferState): void {
  if (transfer.empty()) {
    return;
  }
  const script = page.createElement("script");
  script.setAttribute("type", "application/json");
  script.setAttribute("id", TRANSFER_STATE_ID);
  script.textContent = transfer.toScriptText();
  page.body.append(script);
}

/**
 * The document as HTML, with its doctype when it has one.
 *
 * @param page The document.
 * @returns Its HTML.
 */
function htmlOf(page: Document): string {
  const doctype = page.doctype === null ? "" : `<!DOCTYPE ${page.doctype.name}>`;
  return `${doctype}${page.documentElement.outerHTML}`;
}
