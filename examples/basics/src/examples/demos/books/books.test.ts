import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { HttpTestingHarness, provideHttpTesting } from "@tinker/http/testing";
import { Books } from "./books.ts";

/** The books, with the HTTP transport in memory. */
function books() {
  const fixture = TestBed.providers(...provideHttpTesting())
    .component(Books)
    .build();
  return { fixture, http: new HttpTestingHarness(fixture) };
}

describe("Books", () => {
  test("reads data/books.json, relative to the page, and lists each book", async () => {
    const { fixture, http } = books();
    expect(fixture.root.text())
      .toContain("Loading…");
    await http.respond("data/books.json", [
      { title: "Frankenstein", author: "Mary Shelley", year: 1818 },
    ]);
    expect(fixture.root.queryAll("li")
      .map((item) => item.text()))
      .toEqual(["Frankenstein, Mary Shelley (1818)"]);
    expect(fixture.root.text())
      .not.toContain("Loading…");
    http.verify();
    fixture.destroy();
  });

  test("says so when the file cannot be read", async () => {
    const { fixture, http } = books();
    await http.respond("data/books.json", "missing", { status: 404 });
    expect(fixture.root.text())
      .toContain("The books could not be loaded.");
    fixture.destroy();
  });
});
