// The shell of the API pages. Its children, the API layout and its pages, load when the first API
// page is reached, so the reference data is not in the first download. The reference is written in
// English only: a build in another language says so above its pages. The English build shows no
// note, and the note's text is translated like the rest of the app.

import { Component } from "@tinker/core";
import { RouterOutlet } from "@tinker/router";

// The CLI defines the locale of each build (see the CLI's `appGlobals`). A unit test defines none,
// and then the app is in English.
declare const __TINKER_LOCALE__: string;

const LOCALE = typeof __TINKER_LOCALE__ === "undefined" ? "en" : __TINKER_LOCALE__;

@Component({
  selector: "tk-api-shell",
  imports: [RouterOutlet],
  styles: `
    tk-api-shell { display: block; }
    .api-note {
      max-width: 72rem;
      margin: 1rem auto 0;
      padding: 0.6rem 1.25rem;
      background: var(--accent-soft);
      border-radius: 10px;
    }
  `,
  template: `
    @if (!english) {
      <p class="api-note" i18n="@@api.english">The API reference is written in English only.</p>
    }
    <router-outlet></router-outlet>
  `,
})
export class ApiShell {
  readonly english = LOCALE === "en";
}
