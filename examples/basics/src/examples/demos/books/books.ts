// Data from a server, handed to the browser: the books are a static file, read with
// httpResource and `transfer: true`. Served with server rendering, the server reads the file,
// renders the list, and puts the response in the page; the browser's first load takes it from
// there and sends no request. Served as static files (GitHub Pages), the browser reads the file
// itself. The URL is relative: it is resolved against the page's base, on the server too.
//
// `parse` checks the body: anything but a list of books (a login page answered with 200, say)
// fails the resource, so the card says the books could not be loaded, and the server does not
// hand that body to the browser.

import { Component } from "@tinker/core";
import { Left, Right, type Either } from "@tinker/functional";
import { httpResource } from "@tinker/http";

/** A book of the list. */
export interface Book {
  readonly title: string;
  readonly author: string;
  readonly year: number;
}

@Component({
  selector: "tk-books",
  template: `
    <h2 i18n="@@demo.books.title">Books</h2>
    <p i18n="@@demo.books.note">
      Read from <code>data/books.json</code>. With server rendering, the server reads it and hands
      it to the browser, which sends no request.
    </p>
    <ul>
      @map books.value(); let book; track book.title {
        <li><cite>{{ book.title }}</cite>, {{ book.author }} ({{ book.year }})</li>
      }
    </ul>
    @if (books.state() === "loading") { <p i18n="@@demo.books.loading">Loading…</p> }
    @if (books.state() === "failed") { <p i18n="@@demo.books.failed">The books could not be loaded.</p> }
  `,
})
export class Books {
  readonly books = httpResource("data/books.json", {
    default: [],
    transfer: true,
    parse: bookList,
  });
}

/**
 * Whether `value` is a book: an object with a text title and author, and a number for its year.
 *
 * @param value A value of the body.
 * @returns `true` when it is a book.
 */
function isBook(value: unknown): value is Book {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { title, author, year } = value as Record<string, unknown>;
  return typeof title === "string" && typeof author === "string" && typeof year === "number";
}

/**
 * The books of a response's body, or why it is not a list of books.
 *
 * @param body The body, as the response type `"auto"` reads it.
 * @returns The books, or the Error that refuses the body.
 */
export function bookList(body: unknown): Either<readonly Book[], Error> {
  return Array.isArray(body) && body.every(isBook)
    ? Right.of(body)
    : Left.of(new Error("expected a list of books"));
}
