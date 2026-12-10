// The response a server sends for the page it renders: its status and headers. The app sets them
// while it renders, for example the router: 404 for a URL no route takes, 302 and a Location
// header for a redirect. renderToString provides one per request and returns what was set; in a
// browser there is none, so code that sets it injects it as optional.

import { Injectable } from "../di/index.ts";

@Injectable()
/** The status and headers of the server's response, 200 with no headers until the app sets them. */
export class ServerResponse {
  private code = 200;
  private readonly fields = new Map<string, string>();

  /**
   * The status of the response.
   *
   * @returns The status code: 200 unless the app set another.
   */
  status(): number {
    return this.code;
  }

  /**
   * Sets the status of the response.
   *
   * @param code The status code, such as 404.
   */
  setStatus(code: number): void {
    this.code = code;
  }

  /**
   * The headers the app set.
   *
   * @returns The headers, by name.
   */
  headers(): Readonly<Record<string, string>> {
    return Object.fromEntries(this.fields);
  }

  /**
   * Sets a header of the response, replacing one of the same name.
   *
   * @param name The header's name, such as "Location".
   * @param value Its value.
   */
  setHeader(name: string, value: string): void {
    this.fields.set(name, value);
  }
}
