import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { HttpTestingHarness, provideHttpTesting } from "@tinker/http/testing";
import { match } from "@tinker/functional";
import { bookList, Books } from "./books.ts";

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

  test("says so when the body is not a list of books, such as a page answered with 200", async () => {
    const { fixture, http } = books();
    await http.respond("data/books.json", "<!DOCTYPE html><title>Log in</title>");
    expect(fixture.root.text())
      .toContain("The books could not be loaded.");
    expect(fixture.root.queryAll("li"))
      .toEqual([]);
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

describe("bookList", () => {
  test("takes a list of books", () => {
    const list = [{ title: "Emma", author: "Jane Austen", year: 1815 }];
    expect(match(bookList(list), { Right: (books) => books, Left: () => [] }))
      .toEqual(list);
  });

  test("refuses anything else", () => {
    for (const body of ["<html>", null, [null], [{ title: "Emma", author: "Jane Austen" }]]) {
      expect(match(bookList(body), { Right: () => "", Left: (error) => error.message }))
        .toBe("expected a list of books");
    }
  });
});
