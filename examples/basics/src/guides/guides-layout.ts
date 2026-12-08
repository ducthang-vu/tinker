// The frame of the guides: a sidebar that lists the chapters, and the page of the current URL in
// the outlet. The chapters are listed in the template, so each title can be translated.

import { Component } from "@tinker/core";
import { RouterLink, RouterOutlet } from "@tinker/router";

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
      <aside class="guide-sidebar" aria-label="Chapters" i18n-aria-label="@@guides.chapters">
        <a routerlink="/guides" i18n="@@guides.overview">Overview</a>
        <a routerlink="/guides/creating-a-project"><span class="guide-number">1.</span> <span i18n="@@chapter.creating-a-project.title">Creating a project</span></a>
        <a routerlink="/guides/writing-a-component"><span class="guide-number">2.</span> <span i18n="@@chapter.writing-a-component.title">Writing a component</span></a>
        <a routerlink="/guides/services"><span class="guide-number">3.</span> <span i18n="@@chapter.services.title">Services and injection</span></a>
        <a routerlink="/guides/routes"><span class="guide-number">4.</span> <span i18n="@@chapter.routes.title">Routes and navigation</span></a>
        <a routerlink="/guides/templates"><span class="guide-number">5.</span> <span i18n="@@chapter.templates.title">Expressive templates</span></a>
        <a routerlink="/guides/signals-and-resources"><span class="guide-number">6.</span> <span i18n="@@chapter.signals-and-resources.title">Signals and resources</span></a>
        <a routerlink="/guides/http"><span class="guide-number">7.</span> <span i18n="@@chapter.http.title">Sending HTTP requests</span></a>
        <a routerlink="/guides/directives"><span class="guide-number">8.</span> <span i18n="@@chapter.directives.title">Directives</span></a>
        <a routerlink="/guides/testing"><span class="guide-number">9.</span> <span i18n="@@chapter.testing.title">Testing</span></a>
        <a routerlink="/guides/maybe-and-either"><span class="guide-number">10.</span> <span i18n="@@chapter.maybe-and-either.title">Values that may be missing or fail</span></a>
        <a routerlink="/guides/tasks-and-streams"><span class="guide-number">11.</span> <span i18n="@@chapter.tasks-and-streams.title">Tasks, streams and emitters</span></a>
      </aside>
      <div class="guide-content">
        <router-outlet></router-outlet>
      </div>
    </div>
  `,
  imports: [RouterLink, RouterOutlet],
})
export class GuidesLayout {}
