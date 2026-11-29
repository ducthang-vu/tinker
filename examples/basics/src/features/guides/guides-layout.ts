// The frame of the guides: a sidebar that lists the chapters, and the page of the current URL in
// the outlet. The chapters are in chapters.ts.

import { Component } from "@tinker/core";
import { RouterLink, RouterOutlet } from "@tinker/router";
import { chapterLinks } from "./chapters.ts";

@Component({
  selector: "tk-guides-layout",
  styles: `
    tk-guides-layout { display: block; }
    .guide-frame {
      display: grid;
      grid-template-columns: 15rem minmax(0, 1fr);
      gap: 2.5rem;
      align-items: start;
    }
    .guide-sidebar {
      position: sticky;
      top: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }
    .guide-sidebar a {
      display: flex;
      gap: 0.5rem;
      padding: 0.45rem 0.65rem;
      border-radius: 8px;
      text-decoration: none;
      font-size: 0.92rem;
    }
    .guide-sidebar a:hover { background: var(--surface-2); }
    .guide-sidebar a[aria-current="page"] { color: var(--accent); background: var(--accent-soft); }
    .guide-number { color: var(--muted); }
    .guide-content { min-width: 0; }
    @media (max-width: 760px) {
      .guide-frame { grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
      .guide-sidebar { position: static; flex-direction: row; flex-wrap: wrap; }
      .guide-sidebar a {
        padding: 0.3rem 0.6rem;
        background: var(--surface);
        border: 1px solid var(--border);
      }
    }
  `,
  template: `
    <div class="guide-frame">
      <aside class="guide-sidebar" aria-label="Chapters">
        <a routerlink="/guides">Overview</a>
        @map chapters; let chapter; track chapter.slug {
          <a [routerlink]="chapter.href"><span class="guide-number">{{ $index + 1 }}.</span> {{ chapter.title }}</a>
        }
      </aside>
      <div class="guide-content">
        <router-outlet></router-outlet>
      </div>
    </div>
  `,
  imports: [RouterLink, RouterOutlet],
})
export class GuidesLayout {
  readonly chapters = chapterLinks;
}
