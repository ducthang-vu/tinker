// What renders only in a browser. Served with server rendering, the server leaves these parts
// out, and the browser fills them in as the page hydrates; served as static files (GitHub
// Pages), they render at once.
//
// - WindowSize is a browserOnly component: it reads the window, which a server has not. The
//   server renders its element empty, and the browser creates it there.
// - The time zone is in a @browser block: the parent decides, for this place in its template,
//   and gives a placeholder the server renders instead.

import { Component, Effect, type EffectContext, inject, signal, WINDOW } from "@tinker/core";

@Component({
  selector: "tk-window-size",
  template: `<p><span i18n="@@demo.browser.size">Your window:</span> <strong>{{ width() }} × {{ height() }}</strong></p>`,
  browserOnly: true,
})
export class WindowSize {
  private readonly window = inject(WINDOW);
  readonly width = signal(this.window.innerWidth);
  readonly height = signal(this.window.innerHeight);

  /** Follows the window's size; stops when the component is destroyed. */
  @Effect() follow({ onCleanup }: EffectContext): void {
    const resized = (): void => {
      this.width.set(this.window.innerWidth);
      this.height.set(this.window.innerHeight);
    };
    this.window.addEventListener("resize", resized);
    onCleanup(() => this.window.removeEventListener("resize", resized));
  }
}

@Component({
  selector: "tk-time-zone",
  template: `<p><span i18n="@@demo.browser.zone">Your time zone:</span> <strong>{{ zone }}</strong></p>`,
})
export class TimeZone {
  readonly zone = new Intl.DateTimeFormat()
    .resolvedOptions().timeZone;
}

@Component({
  selector: "tk-in-browser",
  template: `
    <h2 i18n="@@demo.browser.title">In your browser</h2>
    <p i18n="@@demo.browser.note">
      With server rendering, the server leaves these out, and your browser fills them in.
    </p>
    <tk-window-size></tk-window-size>
    @browser {
      <tk-time-zone></tk-time-zone>
    } @placeholder {
      <p i18n="@@demo.browser.placeholder">Your time zone appears once the page runs in your browser.</p>
    }
  `,
  imports: [WindowSize, TimeZone],
})
export class InBrowser {}
