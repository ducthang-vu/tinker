// The browser's renderer while an app hydrates (#432): the view layer places every node it builds,
// and a node adopted from the server is already in its place, so its first placement is skipped.
// A later one moves it as usual, and once the hydration has ended, every call goes through.

import { DelegatingRenderer } from "./delegating-renderer.ts";
import type { Hydration } from "./hydration.ts";
import type { Renderer } from "./renderer.ts";

export class HydratingRenderer extends DelegatingRenderer {
  /**
   * @param inner The renderer every call goes to.
   * @param hydration The app's hydration.
   */
  constructor(inner: Renderer, private readonly hydration: Hydration) {
    super(inner);
  }

  override appendChild(parent: Node, child: Node): void {
    if (!this.placed(parent, child)) {
      super.appendChild(parent, child);
    }
  }

  override insertBefore(parent: Node, child: Node, reference: Node | null): void {
    if (!this.placed(parent, child)) {
      super.insertBefore(parent, child, reference);
    }
  }

  /**
   * Whether `child` is a node adopted in its place, placed for the first time while the app
   * hydrates: a later placement (a row moved while the page hydrates) goes through.
   */
  private placed(parent: Node, child: Node): boolean {
    return child.parentNode === parent && this.hydration.firstPlacement(child);
  }
}
