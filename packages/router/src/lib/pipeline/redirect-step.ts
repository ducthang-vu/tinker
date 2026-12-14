// The redirect step: asks the matched routes, root first, whether to send the navigation elsewhere.
// Each route's `redirect` runs in the injection context of the router, so it can `inject`. The
// first one that returns a URL decides. A throw stops the navigation with a Failed.

import { type Injector, runInInjectionContext } from "@tinker/core";
import { fail, succeed, type Task } from "@tinker/functional";
import type { AppPath } from "../destination/app-path.ts";
import type { MatchedRequest } from "./request.ts";
import type { RedirectStep } from "./steps.ts";
import { failed, Redirect, type Stop } from "./stop.ts";

/**
 * The redirect step for a router with `injector`.
 *
 * @param injector The injector whose context the routes' redirects run in.
 * @returns A redirect step: a task that stops with a Redirect for the first route that redirects,
 *   or succeeds with the request.
 */
export function createRedirectStep(injector: Injector): RedirectStep {
  return (matched): Task<MatchedRequest, Stop | Error> => {
    try {
      const target = matched.chain.reduce<AppPath | undefined>(
        (found, level) =>
          found ?? runInInjectionContext(injector, () => level.route.redirect?.(matched)),
        undefined,
      );
      return target === undefined
        ? succeed(matched)
        : fail(Redirect.of(matched, target));
    } catch (cause) {
      return fail(failed(matched, cause, "REDIRECT"));
    }
  };
}
