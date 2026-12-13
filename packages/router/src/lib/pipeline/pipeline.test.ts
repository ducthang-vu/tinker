import { describe, expect, test } from "vitest";
import { type AppPath, type Segment, makeAppPath } from "../destination/app-path.ts";
import { builderOver } from "../destination/test-builder.ts";
import { createTask, Left, Right, run, fail, succeed, type Either, type Task } from "@tinker/functional";
import type { MatchedRequest, NavigationRequest } from "./request.ts";
import { createPipeline } from "./pipeline.ts";
import { follow } from "./follow.ts";
import type { PipelineSteps } from "./steps.ts";
import { failed, guardRejected, noRoute, Redirect, type Stop } from "./stop.ts";
import { StopCommand, StopPayload } from "./guard-step.ts";

/** A destination of literal segments for a path such as "/todos/7". */
function destinationOf(path: string): AppPath {
  return makeAppPath(
    path.split("/")
      .filter((segment) => segment !== "")
      .map((value): Segment => ({ kind: "segment", value })),
    {},
    undefined,
  );
}

const targets = [{ path: "/login", component: class {} }, { path: "/home", component: class {} }, { path: "/elsewhere", component: class {} }] as const;

/** A destination for one of the targets above, built by the URL builder. */
function to(path: "login" | "home" | "elsewhere") {
  return builderOver(targets)
    .to(path)
    .build();
}

const ref = { id: 1, destination: destinationOf("/todos/7"), trace: [] };

const request: NavigationRequest = {
  id: 1,
  destination: destinationOf("/todos/7"),
  state: null,
  arrival: "push",
  redirectFrom: [], activatedRoutes: [], trace: [],
};

/**
 * Steps that pass the request through, each recording its name in `log`. A test replaces the step
 * it is about.
 */
function fakeSteps(log: string[], overrides: Partial<PipelineSteps> = {}): PipelineSteps {
  return {
    match: (r) => {
      log.push("match");
      return succeed({ ...r, chain: [] });
    },
    redirect: (m) => {
      log.push("redirect");
      return Right.of<MatchedRequest, Stop>(m);
    },
    deactivate: (matched) => succeed(matched),
    guards: (m) => {
      log.push("guards");
      return succeed(m);
    },
    commit: (m) => {
      log.push("commit");
      return succeed(m);
    },
    ...overrides,
  };
}

/** The outcome of a task run to its end: its success, or its stop. */
function outcomeOf(
  task: Task<MatchedRequest, Stop | Error>,
): { ok?: MatchedRequest; error?: Stop | Error } {
  const seen: { ok?: MatchedRequest; error?: Stop | Error }[] = [];
  run(task, {
    next: (value) => {
      seen.push({ ok: value });
    },
    error: (error) => {
      seen.push({ error });
    },
  });
  return seen[0] ?? {};
}

describe("the pipeline's order", () => {
  test("runs match, redirect, guards and commit in order, and succeeds with the matched request", () => {
    const log: string[] = [];
    const outcome = outcomeOf(createPipeline(fakeSteps(log))(request));
    expect(log)
      .toEqual(["match", "redirect", "guards", "commit"]);
    expect(outcome.ok?.destination.format())
      .toBe("/todos/7");
  });

  test("building the pipeline runs no step: nothing happens until the task is run", () => {
    const log: string[] = [];
    const task = createPipeline(fakeSteps(log))(request);
    expect(log)
      .toEqual([]);
    outcomeOf(task);
    expect(log)
      .toHaveLength(4);
  });

  test("each step receives the result of the step before it", () => {
    const seen: number[] = [];
    const steps = fakeSteps([], {
      match: (r) => succeed({ ...r, chain: [], redirectFrom: [destinationOf("/home")] }),
      guards: (m) => {
        seen.push(m.redirectFrom.length);
        return succeed(m);
      },
    });
    outcomeOf(createPipeline(steps)(request));
    expect(seen)
      .toEqual([1]);
  });
});

describe("stops", () => {
  test("no route stops at match: the later steps do not run", () => {
    const log: string[] = [];
    const steps = fakeSteps(log, {
      match: () => fail(noRoute(ref)),
    });
    const outcome = outcomeOf(createPipeline(steps)(request));
    expect(log)
      .toEqual([]);
    expect(outcome.error)
      .toMatchObject({ kind: "rejected", reason: "NO_ROUTE" });
  });

  test("a redirect stops at redirect: guards and commit do not run", () => {
    const log: string[] = [];
    const steps = fakeSteps(log, {
      redirect: () => Left.of<Stop, MatchedRequest>(Redirect.of(ref, to("login"))),
    });
    const outcome = outcomeOf(createPipeline(steps)(request));
    expect(log)
      .toEqual(["match"]);
    expect(outcome.error)
      .toBeInstanceOf(Redirect);
  });

  test("a rejection from the guards stops before the commit", () => {
    const log: string[] = [];
    const steps = fakeSteps(log, {
      guards: () => fail<Stop>(guardRejected(ref, "/todos", new StopCommand(new StopPayload()), "ACTIVATE_GUARD")),
    });
    const outcome = outcomeOf(createPipeline(steps)(request));
    expect(log)
      .toEqual(["match", "redirect"]);
    expect(outcome.error)
      .toMatchObject({ kind: "rejected", reason: "GUARD" });
  });

  test("a step that throws outside its own failures fails the navigation as PIPELINE", () => {
    const steps = fakeSteps([], {
      redirect: () => {
        throw new Error("boom");
      },
    });
    const outcome = outcomeOf(follow(createPipeline(steps), request));
    expect(outcome.error)
      .toMatchObject({ kind: "rejected", reason: "FAILED", source: "PIPELINE" });
  });

  test("a failure in the commit step is the pipeline's failure", () => {
    const cause = new Error("refused");
    const steps = fakeSteps([], {
      commit: () => fail<Stop>(failed(ref, cause, "COMMIT")),
    });
    const outcome = outcomeOf(createPipeline(steps)(request));
    expect(outcome.error)
      .toMatchObject({ kind: "rejected", reason: "FAILED" });
  });

  test("a navigation past the redirect cap stops at match, before anything else", () => {
    const log: string[] = [];
    const steps = fakeSteps(log, {
      match: () => fail(failed(ref, new Error("too many redirects"), "MATCH")),
    });
    const outcome = outcomeOf(createPipeline(steps)({ ...request, redirectFrom: Array.from({ length: 11 }, () => destinationOf("/x")) }));
    expect(log)
      .toEqual([]);
    expect(outcome.error)
      .toMatchObject({ kind: "rejected", reason: "FAILED" });
  });
});

describe("types", () => {
  test("a step that is a Task is run by the pipeline in the same chain as an Either step", () => {
    const direct: Either<MatchedRequest, Stop> = Right.of<MatchedRequest, Stop>({
      ...request,
      chain: [],
    });
    const lifted: Task<MatchedRequest, Stop | Error> = createTask(direct);
    expect(outcomeOf(lifted).ok?.destination.format())
      .toBe("/todos/7");
  });
});
