// The guides' overview: a card for each chapter, with its title and what it covers.

import { Component } from "@tinker/core";
import { RouterLink } from "@tinker/router";
import { chapterLinks } from "./chapters.ts";

@Component({
  selector: "tk-guides-index",
  styles: `
    tk-guides-index { display: block; }
    .guide-cards {
      margin-top: 2rem;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      gap: 1rem;
    }
    .guide-card {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      padding: 1.1rem 1.2rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      text-decoration: none;
    }
    .guide-card:hover { border-color: var(--accent); }
    .guide-card span { color: var(--muted); font-size: 0.9rem; }
  `,
  template: `
    <header class="intro">
      <p class="eyebrow">Guides</p>
      <h1>Guides</h1>
      <p class="lede">
        Chapters on using Tinker. Each one starts with the simplest use, with an example, and then
        covers the details.
      </p>
    </header>
    <div class="guide-cards">
      @map chapters; let chapter; track chapter.slug {
        <a class="guide-card" [routerlink]="chapter.href">
          <span>Chapter {{ $index + 1 }}</span>
          <strong>{{ chapter.title }}</strong>
          <span>{{ chapter.summary }}</span>
        </a>
      }
    </div>
  `,
  imports: [RouterLink],
})
export class GuidesIndex {
  readonly chapters = chapterLinks;
}
