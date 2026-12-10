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

import { provide, type Provider } from "../di/index.ts";
import { DEV_MODE, DEV_WARNING, DOCUMENT } from "./internal/tokens.ts";
import type { Class } from "../utils/types.ts";
import { Engine } from "./internal/engine.ts";
import { PendingTasks } from "./pending-tasks.ts";
import { ServerResponse } from "./server-response.ts";
import { TRANSFER_STATE_ID, TransferState } from "./transfer-state.ts";
import { SERVER_RENDERED } from "./server-swap.ts";
import { use, valueOrThrow } from "@tinker/functional";

/** How long renderToString waits for pending work by default, in milliseconds. */
const DEFAULT_TIMEOUT = 10_000;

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
 * @throws The error that stopped the root from starting, such as a missing host element.
 */
export async function renderToString<T extends object>(
  type: Class<T>,
  options: RenderToStringOptions,
): Promise<RenderResult> {
  const response = new ServerResponse();
  const transfer = TransferState.recording();
  const engine = Engine.create({
    providers: [
      provide(DOCUMENT, { useValue: options.document }),
      provide(ServerResponse, { useValue: response }),
      provide(TransferState, { useValue: transfer }),
      ...(options.providers ?? []),
    ],
  });
  const started = engine.bootstrap(type);
  use(started, { Left: () => engine.destroy(), Right: () => undefined });
  // The browser's bootstrap finds the mark, and swaps this page for the running app.
  valueOrThrow(started).host.nativeElement.setAttribute(SERVER_RENDERED, "");
  const timeout = options.timeout ?? DEFAULT_TIMEOUT;
  const settled = await settle(engine, engine.get(PendingTasks), Date.now() + timeout);
  if (!settled && engine.get(DEV_MODE)) {
    engine.get(DEV_WARNING)(`renderToString: work was still pending after ${timeout} ms, so the `
      + "page is rendered as it was. Raise the timeout, or find the request that does not end.");
  }
  writeTransferState(options.document, transfer);
  const html = htmlOf(options.document);
  engine.destroy();
  return { html, status: response.status(), headers: response.headers() };
}

/**
 * Runs change detection until no work is pending, or the deadline passes. Work that ends can start
 * more (a resource that reads loaded data), so the check is made again after each render.
 *
 * @param engine The app's engine.
 * @param pending The app's pending tasks.
 * @param deadline When to stop waiting, as a time in milliseconds.
 * @returns `true` when the app settled, `false` when the deadline passed first.
 */
async function settle(engine: Engine, pending: PendingTasks, deadline: number): Promise<boolean> {
  engine.flush();
  // A task ends before the code waiting on it runs (a resource sets its value a few promise steps
  // later): one turn of the event loop lets that code run before the page is rendered.
  await nextTurn();
  engine.flush();
  if (pending.idle()) {
    return true;
  }
  const left = deadline - Date.now();
  if (left <= 0) {
    return false;
  }
  await idleOrTimeout(pending, left);
  return settle(engine, pending, deadline);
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
 * Waits until no work is pending, or `ms` milliseconds pass.
 *
 * @param pending The app's pending tasks.
 * @param ms The longest wait, in milliseconds.
 * @returns A promise that resolves at the first of the two.
 */
function idleOrTimeout(pending: PendingTasks, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    void pending.whenIdle()
      .then(() => {
        clearTimeout(timer);
        resolve();
      });
  });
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
