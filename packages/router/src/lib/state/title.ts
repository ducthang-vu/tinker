// Title: the title of the document. The router sets it when a navigation shows a titled route.
// It writes the document that DOCUMENT provides. Where the app provides none, as on a server, it
// sets nothing, and a server that needs the title provides its own Title. An app that wants another
// way to set it provides its own Title, before provideRouter.

import { DOCUMENT, inject } from "@tinker/core";

/** Sets the title of the document. */
export class Title {
  private readonly page = inject(DOCUMENT, { optional: true });

  /**
   * Sets the title of the document, when there is one.
   *
   * @param value The new title.
   */
  set(value: string): void {
    if (this.page) {
      this.page.title = value;
    }
  }
}
