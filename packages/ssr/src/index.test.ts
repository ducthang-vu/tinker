// @vitest-environment node
import { describe, expect, test } from "vitest";
import * as ssr from "./index.ts";

describe("the public API of @tinker/ssr", () => {
  test("exports the request handler and the manifest's file name", () => {
    expect(Object.keys(ssr)
      .sort())
      .toEqual(["MANIFEST_FILE", "requestHandler"]);
  });
});
