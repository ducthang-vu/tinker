// The page for a URL that no route matches. The `**` route shows it, so the router matched: on a
// server, the page sets the 404 itself.

import { Component, inject, ServerResponse } from "@tinker/core";
import { RouterLink } from "@tinker/router";

@Component({
  selector: "tk-not-found",
  template: `
    <section class="intro">
      <p class="eyebrow">404</p>
      <h1 i18n="@@notfound.title">Page not found</h1>
      <p class="lede" i18n="@@notfound.lede"><a routerlink="/">Back to the examples</a></p>
    </section>
  `,
  imports: [RouterLink],
})
export class NotFound {
  constructor() {
    // In a browser there is no response to set.
    inject(ServerResponse, { optional: true })
      ?.setStatus(404);
  }
}
