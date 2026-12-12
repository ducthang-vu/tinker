// The practical examples: each card is one part of the framework, working. Their source is in
// examples/basics/src/examples/demos, one folder per topic (see main.ts).

import { Component } from "@tinker/core";
import { Books } from "./demos/books/books.ts";
import { Clock } from "./demos/clock/clock.ts";
import { Counter } from "./demos/counter/counter.ts";
import { InBrowser } from "./demos/in-browser/in-browser.ts";
import { Notice } from "./demos/notice/notice.ts";
import { Plurals } from "./demos/plurals/plurals.ts";
import { Patterns } from "./demos/patterns/patterns.ts";
import { Todos } from "./demos/todos/todos.ts";

@Component({
  selector: "tk-examples",
  template: `
    <header class="intro">
      <p class="eyebrow" i18n="@@examples.eyebrow">Practical examples</p>
      <h1 i18n="@@examples.title">Examples</h1>
      <p class="lede" i18n="@@examples.lede">
        Each card is a small, working part of Tinker. The source of each is in
        <code>examples/basics/src/examples/demos</code>, one folder per topic.
      </p>
    </header>
    <div class="demos">
      <tk-counter></tk-counter>
      <tk-clock></tk-clock>
      <tk-todos></tk-todos>
      <tk-books></tk-books>
      <tk-in-browser></tk-in-browser>
      <tk-patterns></tk-patterns>
      <tk-notice></tk-notice>
      <tk-plurals></tk-plurals>
    </div>
  `,
  imports: [Counter, Clock, Todos, Books, InBrowser, Patterns, Notice, Plurals],
})
export class Examples {}
