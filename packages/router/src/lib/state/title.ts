// Title: the title of the document. The router sets it when a navigation shows a titled route.
// An app that wants another way to set it provides its own Title, before provideRouter.

/** Sets the title of the document. */
export class Title {
  /**
   * Sets the title of the document.
   *
   * @param value The new title.
   */
  set(value: string): void {
    // On a server there is no document, so nothing is set. A server that needs the title provides
    // its own Title.
    if (typeof document !== "undefined") {
      document.title = value;
    }
  }
}
