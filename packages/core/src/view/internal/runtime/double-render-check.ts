// The double-render check: in development mode, a view that renders twice in one
// tick is reported, once per component.
//
// With the order of a tick (see TaskQueue), a view renders once per change when
// data flows down the view tree. It renders twice only when something changed what
// it reads after it rendered: a view or an effect that runs after it (data flowing
// up), or the view's own update. The second render is right, but the first was
// wasted, and the page showed a state that never settled.
//
// A tick is one pass, and so are the rounds after the render hooks ran: a hook
// that measures the page and writes a signal starts a new pass, so the views that
// read it render again without a report.

import type { ViewNode } from "./schedulers/view-scheduler.ts";

export class DoubleRenderCheck {
  /** The views rendered in the current pass. */
  private readonly rendered = new Set<ViewNode>();
  /** The names already reported: one report per name. */
  private readonly reported = new Set<string>();
  /** Whether a pass is running (a tick): a render outside a tick is a first render. */
  private active = false;

  /**
   * @param enabled Whether the app is in development mode: otherwise, nothing is checked.
   * @param report Where a report goes.
   */
  constructor(
    private readonly enabled: boolean,
    private readonly report: (message: string) => void,
  ) {}

  /** A pass starts: a tick, or the rounds after the render hooks ran. */
  startPass(): void {
    this.rendered.clear();
    this.active = true;
  }

  /** The tick is over. */
  endTick(): void {
    this.rendered.clear();
    this.active = false;
  }

  /** The view at `node` rendered; `name` names it in a report. */
  viewRendered(node: ViewNode, name: string): void {
    if (!this.enabled || !this.active) {
      return;
    }
    if (!this.rendered.has(node)) {
      this.rendered.add(node);
      return;
    }
    if (!this.reported.has(name)) {
      this.reported.add(name);
      this.report(
        `${name} rendered twice in one tick: after it rendered, something that runs after it `
        + "changed a signal it reads, usually a view or an effect below it (data flowing up the "
        + "view tree). See \"What runs out of order\" in docs/change-detection.md.",
      );
    }
  }
}
