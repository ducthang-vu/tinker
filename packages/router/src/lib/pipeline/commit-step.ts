// The commit step: the last step of the pipeline. It commits in three parts, so a failure leaves no
// half-committed router: first the activated routes are computed, which changes nothing; then the
// browser is written, which can be refused; only then are the routes set, which cannot fail for an
// expected reason. A push adds a history entry. A pop replaces the current entry with the
// destination, since the browser has already moved.

import { fromComputation, type Task } from "@tinker/functional";
import type { MatchedRequest } from "./request.ts";
import type { CommitStep } from "./steps.ts";
import { failed, type Stop } from "./stop.ts";

/** The browser, as the commit step writes to it: the URL, and the two ways to change it. */
export interface BrowserWriter {
  /** Add a history entry for `url`, with `state`. */
  go(url: string, state: unknown): void;
  /** Replace the current entry with `url`, with `state`. */
  replace(url: string, state: unknown): void;
}

/** What the commit step needs: the browser, and how to prepare the activated routes. */
export interface CommitOptions {
  /** The browser the commit writes to. */
  readonly browser: BrowserWriter;
  /**
   * Computes the activated routes for the matched levels, and returns the function that sets them.
   * It changes nothing itself: the commit calls the setter only after the browser is written.
   */
  readonly prepare: (matched: MatchedRequest) => () => void;
}

/**
 * The commit step for a router.
 *
 * @param options The browser and the activation.
 * @returns A commit step: succeeds with the navigation once it is committed, or stops with Failed.
 */
export function createCommitStep(options: CommitOptions): CommitStep {
  return (matched): Task<MatchedRequest, Stop | Error> =>
    fromComputation<MatchedRequest, Stop | Error>((ok, error) => {
      let setRoutes: () => void;
      try {
        setRoutes = options.prepare(matched);
        const target = matched.destination.format();
        if (matched.arrival === "push") {
          options.browser.go(target, matched.state);
        } else {
          // The browser has already moved on a back or forward move, so the entry is replaced with
          // the destination, whether or not it differs from the last committed URL.
          options.browser.replace(target, matched.state);
        }
      } catch (cause) {
        // Nothing is set yet: a refused write or a failed preparation leaves the router as it was.
        error(failed(matched, cause, "COMMIT"));
        return;
      }
      setRoutes();
      ok(matched);
    });
}
