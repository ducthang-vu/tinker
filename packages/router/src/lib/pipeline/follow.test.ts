import { describe, expect, test } from "vitest";
import { makeAppPath } from "../destination/app-path.ts";
import { rejectionOf } from "./follow.ts";
import type { NavigationRef } from "./navigation-outcome.ts";
import { noRoute } from "./stop.ts";

const navigation: NavigationRef = {
  id: 1,
  destination: makeAppPath([], {}, undefined),
  trace: [],
};

describe("rejectionOf", () => {
  test("a rejection is the navigation's rejection, as it is", () => {
    const rejected = noRoute(navigation);
    expect(rejectionOf(navigation, rejected))
      .toBe(rejected);
  });

  test("an error the pipeline raised fails the navigation as PIPELINE", () => {
    const cause = new Error("boom");
    expect(rejectionOf(navigation, cause))
      .toMatchObject({ kind: "rejected", reason: "FAILED", source: "PIPELINE", cause });
  });
});
