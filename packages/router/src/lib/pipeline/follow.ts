// The redirect driver: runs the pipeline for a request, and follows each redirect as a new request.
// A redirect keeps the navigation's id, moves the destination to the redirect's target, and appends
// the URL it came from to `redirectFrom`, so the match step can cap the chain. Every other stop
// ends the navigation as a Rejected. The driver is one Task, so cancelling it cancels the redirect
// chain.

import {
  Stream,
  fail,
  flatMap,
  match,
  run,
  succeed,
  Left,
  Right,
  type Either,
  type Task,
} from "@tinker/functional";
import type { MatchedRequest, NavigationRequest } from "./request.ts";
import type { NavigationRef, Rejected } from "./navigation-outcome.ts";
import { failed, Redirect, type Stop } from "./stop.ts";

/**
 * Runs the pipeline's task for a request, and hands its result over as a value: a Right with the
 * matched request, or a Left with the stop. A failure that is not a stop (a step threw outside its
 * own guards) becomes a failed rejection of the request, so the driver can branch on the stop. A
 * cancel reaches the pipeline's task. The task fails only with an Error the stream itself raised.
 *
 * @param request The request the task runs, which names the navigation a failure belongs to.
 * @param task The pipeline's task for the request.
 * @returns A task of the result, which never fails.
 */
function settled(
  request: NavigationRequest,
  task: Task<MatchedRequest, Stop | Error>,
): Task<Either<MatchedRequest, Stop>, Error> {
  return Stream.from<never, Either<MatchedRequest, Stop>, never>((sink) =>
    run(task, {
      ok: (matched) => sink.end(Right.of<Either<MatchedRequest, Stop>, never>(Right.of(matched))),
      error: (stop) => sink.end(Right.of<Either<MatchedRequest, Stop>, never>(Left.of(
        stop instanceof Error ? failed(request, stop, "PIPELINE") : stop,
      ))),
    }));
}

/**
 * The rejection a navigation ends with: a Rejected as it is, or, for a failure that is not a
 * rejection (the pipeline threw outside its own steps), a failed rejection with source PIPELINE.
 *
 * @param navigation The navigation that failed.
 * @param reason The rejection, or the error that the pipeline raised.
 * @returns The rejection the navigation ends with.
 */
export function rejectionOf(navigation: NavigationRef, reason: Rejected | Error): Rejected {
  return reason instanceof Error ? failed(navigation, reason, "PIPELINE") : reason;
}

/**
 * The request a redirect asks for: the same navigation, to the redirect's target.
 *
 * @param request The request that was redirected.
 * @param redirect The redirect stop it produced.
 * @returns The next request, with the redirected URL appended to `redirectFrom`.
 */
function redirected(request: NavigationRequest, redirect: Redirect): NavigationRequest {
  return {
    ...request,
    destination: redirect.target,
    redirectFrom: [...request.redirectFrom, request.destination],
    trace: [...request.trace, { step: "REDIRECT", to: redirect.target.format() }],
  };
}

/**
 * Runs the navigation for `request`, following its redirects, until it commits or is rejected.
 *
 * @param pipeline The pipeline, a function from a request to the task that runs it.
 * @param request The first request of the navigation.
 * @returns A task of the committed request, or the Rejected that stopped the navigation.
 */
export function follow(
  pipeline: (request: NavigationRequest) => Task<MatchedRequest, Stop | Error>,
  request: NavigationRequest,
): Task<MatchedRequest, Rejected | Error> {
  return flatMap(settled(request, pipeline(request)), (result) =>
    match<MatchedRequest, Stop, Task<MatchedRequest, Rejected | Error>>(result, {
      Right: (matched) => succeed(matched),
      Left: (stop) => stop instanceof Redirect
        ? follow(pipeline, redirected(request, stop))
        : fail(stop),
    }));
}
