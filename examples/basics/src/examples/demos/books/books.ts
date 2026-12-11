// Data from a server, handed to the browser: the books are a static file, read with
// httpResource and `transfer: true`. Served with server rendering, the server reads the file,
// renders the list, and puts the response in the page; the browser's first load takes it from
// there and sends no request. Served as static files (GitHub Pages), the browser reads the file
// itself. The URL is relative: it is resolved against the page's base, on the server too.

import { Component } from "@tinker/core";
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
  readonly books = httpResource<readonly Book[]>("data/books.json", { default: [], transfer: true });
}
