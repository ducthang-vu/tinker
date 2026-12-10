// The swap of a server-rendered page for the running app (render-and-swap). A server render marks
// the root's host element; in the browser, bootstrap renders the app into that host while a copy
// of the server's HTML stays on screen, then shows the app and removes the copy once the app has
// settled: no work is pending (data, navigation), and the render that work scheduled has run. The
// page is never empty, and never shown twice. Past a timeout the swap is made anyway, so an app
// whose work never ends (a stream that stays open) still shows.

/** The attribute that marks a root's host element as rendered on a server. */
export const SERVER_RENDERED = "tk-server-rendered";

/** How long the browser waits for the app to settle before it swaps anyway, in milliseconds. */
export const SWAP_TIMEOUT = 10_000;

/** The part of the pending tasks the settle check reads. */
export interface Pending {
  idle(): boolean;
  whenIdle(): Promise<void>;
}

/** What the settle check schedules with: the app's tick scheduler. */
export interface Scheduler {
  schedule(run: () => void): void;
}

/**
 * Runs `run` once the app has settled: no work is pending, and the render that work scheduled has
 * run. Work that a render starts (a lazy route, a child's request) delays it again.
 *
 * @param pending The app's pending tasks.
 * @param scheduler The app's tick scheduler, whose next tick runs after the render.
 * @param run What to run.
 */
export function whenSettled(pending: Pending, scheduler: Scheduler, run: () => void): void {
  void pending.whenIdle()
    .then(() => scheduler.schedule(() =>
      pending.idle() ? run() : whenSettled(pending, scheduler, run)));
}

/**
 * Prepares `host` for the app when a server rendered it: a copy of the server's HTML takes its
 * place on screen, and the host is emptied and hidden, for the app to render into.
 *
 * @param host The root's host element.
 * @returns What shows the app and removes the copy, or `undefined` when the host was not rendered
 *   on a server.
 */
export function hideServerRender(host: Element): (() => void) | undefined {
  if (!host.hasAttribute(SERVER_RENDERED)) {
    return undefined;
  }
  host.removeAttribute(SERVER_RENDERED);
  const shown = host.cloneNode(true) as Element;
  host.before(shown);
  host.replaceChildren();
  host.setAttribute("hidden", "");
  let done = false;
  return () => {
    if (done) {
      return;
    }
    done = true;
    shown.remove();
    host.removeAttribute("hidden");
  };
}
