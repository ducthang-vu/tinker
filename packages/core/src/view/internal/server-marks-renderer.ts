// The renderer of a render on a server: the browser's, which also records what each dynamic
// region holds, so the page can open each one with a mark for hydration (#432).
//
// An empty comment is an anchor (of a block, a row of a `@for`, a view container), and what it
// shows is inserted before it, or before a node already in its region. Once the render has
// settled, `markRegions` puts a `<!--[-->` before the first node of each region (before the
// anchor itself when the region is empty):
//
//   <!--[--><li>a</li><!---->      the region of the anchor, then the anchor
//
// The marks are placed at the end, not as nodes are inserted, since a region's nodes can move
// while the page renders (a `@for` places its rows again in a new order).

import { REGION_START } from "../hydration-markers.ts";
import { DelegatingRenderer } from "./delegating-renderer.ts";

/** The DOM's node type of a comment: fixed by the DOM standard. */
const COMMENT_NODE = 8;

export class ServerMarksRenderer extends DelegatingRenderer {
  /** The anchor of the region each node was inserted into, last. */
  private readonly regionOf = new WeakMap<Node, Node>();

  override insertBefore(parent: Node, child: Node, reference: Node | null): void {
    const anchor = reference !== null && isAnchor(reference)
      ? reference
      : reference === null ? undefined : this.regionOf.get(reference);
    if (anchor !== undefined) {
      this.regionOf.set(child, anchor);
    }
    super.insertBefore(parent, child, reference);
  }

  /**
   * Opens each region under `root` with a mark: before the first of its nodes, or before its
   * anchor when it holds none. An outer region's mark goes before the marks of the regions in it.
   *
   * @param root The node whose regions are marked: the root's host element.
   */
  markRegions(root: Node): void {
    // An outer region's anchor comes after the anchors in it: marked first, its mark ends first.
    anchorsUnder(root)
      .reverse()
      .forEach((anchor) => {
        const first = this.firstOf(anchor);
        anchor.parentNode!.insertBefore(this.createComment(REGION_START), first);
      });
  }

  /** The first node of the region of `anchor`, among its siblings: the anchor when it has none. */
  private firstOf(anchor: Node): Node {
    let first = anchor;
    for (let node = anchor.previousSibling; node !== null; node = node.previousSibling) {
      if (this.regionOf.get(node) === anchor) {
        first = node;
      }
    }
    return first;
  }
}

/**
 * Whether `node` is an anchor: an empty comment.
 *
 * @param node The node.
 * @returns `true` for an anchor.
 */
function isAnchor(node: Node): boolean {
  return node.nodeType === COMMENT_NODE && (node as Comment).data === "";
}

/**
 * The anchors under `root`, in document order.
 *
 * @param root The node searched.
 * @returns Its anchors.
 */
function anchorsUnder(root: Node): Node[] {
  return [...root.childNodes].flatMap((node) => isAnchor(node)
    ? [node]
    : anchorsUnder(node));
}
