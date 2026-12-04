import { describe, expect, test } from "vitest";
import { fail, Left, Right, succeed, toPromise, type Either } from "@tinker/functional";
import { HttpRequest } from "./request.ts";
import { parsedBody, parsedResponse } from "./body.ts";

const request = new HttpRequest("GET", "/todos", { params: { page: 2 } });
const response = (body: unknown) => succeed({ status: 200, headers: { "x-total": "1" }, body });

/** A list of titles, or why the body is not one. */
const titles = (body: unknown): Either<string[], Error> =>
  Array.isArray(body) && body.every((item) => typeof item === "string")
    ? Right.of(body)
    : Left.of(new Error("expected a list of titles"));

describe("parsedBody", () => {
  test("without a parser, the body is taken as it is", async () => {
    expect(await toPromise(parsedBody(response({ any: "shape" }), request)))
      .toEqual({ any: "shape" });
  });

  test("a body the parser accepts is its value", async () => {
    expect(await toPromise(parsedBody(response(["milk"]), request, titles)))
      .toEqual(["milk"]);
  });

  test("a body the parser refuses is an error naming the request, with the refusal as cause", async () => {
    const failure = toPromise(parsedBody(response({ title: "milk" }), request, titles));
    await expect(failure)
      .rejects
      .toThrow("The body of GET /todos?page=2 is not valid: expected a list of titles");
    await expect(failure.catch((error: Error) => (error.cause as Error).message))
      .resolves
      .toBe("expected a list of titles");
  });

  test("a failed request is not parsed", async () => {
    await expect(toPromise(parsedBody(fail(new Error("offline")), request, titles)))
      .rejects
      .toThrow("offline");
  });
});

describe("parsedResponse", () => {
  test("keeps the status and headers, with the body as the parser gives it", async () => {
    expect(await toPromise(parsedResponse(response(["milk"]), request, titles)))
      .toEqual({ status: 200, headers: { "x-total": "1" }, body: ["milk"] });
  });
});
