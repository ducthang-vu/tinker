// The marks a server render leaves in its HTML for hydration (#432): what the HTML would otherwise
// lose, and what the browser needs to find its way through the server's nodes.
//
// - Two texts next to each other are parsed back as one: a `<!--tk-sep-->` goes between them.
// - An empty text is not in the HTML at all: a `<!--tk-empty-->` goes where it was.
// - What a block or a view container renders sits before its anchor, an empty comment, and the
//   template around it does not know how many nodes that is: a `<!--[-->` opens it (written by
//   the server's renderer, ServerMarksRenderer).
// - The content a component's `<slot>` shows is built before the component, so the browser cannot
//   adopt it where it is: `<!--tk-slot-->` and `<!--/tk-slot-->` go around it (written by the
//   template builder, when HYDRATION_MARKERS is on).
//
//   Hello <b>you</b>, {{name}}@if (late) { again }
//   → Hello <b>you</b>, Ada<!--tk-sep--> again<!---->
//
// The content of an element whose text the HTML parser does not split into nodes (`<textarea>`,
// `<title>`, `<script>`, `<style>`) is left as it is: a comment there would be read as text.

import { InjectionToken } from "../di/index.ts";

/** The mark between two texts that are next to each other. */
export const TEXT_SEPARATOR = "tk-sep";

/** The mark where an empty text is. */
export const EMPTY_TEXT = "tk-empty";

/** The mark before the content a `<slot>` shows. */
export const SLOT_START = "tk-slot";

/** The mark after the content a `<slot>` shows. */
export const SLOT_END = "/tk-slot";

/**
 * The mark that opens a dynamic region on a server: what a block (`@if`, `@for`, a row of a
 * `@for`) or a view container (a router outlet) renders, before its anchor. Every empty comment
 * a server render places is an anchor, and closes the region its mark opened:
 * `<!--[-->…<!---->`.
 */
export const REGION_START = "[";

/** The attribute on the element of a browser-only component, left empty by a server render. */
export const BROWSER_ONLY = "tk-browser-only";

/** Whether the template builder renders for a server: it marks the content of slots, and leaves the
 * elements of browser-only components empty. On for a render on a server, off when not provided. */
export const HYDRATION_MARKERS = new InjectionToken<boolean>("HYDRATION_MARKERS");

/** The DOM's node types: numbers fixed by the DOM standard, not read from a global `Node`. */
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

/** The elements whose content the HTML parser reads as raw text, not as nodes. */
const RAW_TEXT = new Set(["textarea", "title", "script", "style", "xmp", "iframe", "noembed",
  "noframes", "noscript", "plaintext"]);

/**
 * Marks the texts under `root` that its HTML would lose: a separator between two texts next to
 * each other, and a mark before an empty text. Raw-text elements are left as they are.
 *
 * @param root The node whose descendants are marked: the root's host element.
 */
export function markTexts(root: Node): void {
  if (root.nodeType === ELEMENT_NODE && RAW_TEXT.has((root as Element).localName)) {
    return;
  }
  const children = [...root.childNodes];
  children.forEach((child, index) => {
    if (isText(child)) {
      if (index > 0 && isText(children[index - 1]!)) {
        root.insertBefore(commentOf(root, TEXT_SEPARATOR), child);
      }
      if (child.data === "") {
        root.insertBefore(commentOf(root, EMPTY_TEXT), child);
      }
    } else {
      markTexts(child);
    }
  });
}

/**
 * Whether `node` is a text.
 *
 * @param node The node.
 * @returns `true` for a text node.
 */
function isText(node: Node): node is Text {
  return node.nodeType === TEXT_NODE;
}

/**
 * A comment holding `mark`, in the document of `node`.
 *
 * @param node A node of the document.
 * @param mark The comment's text.
 * @returns The comment.
 */
function commentOf(node: Node, mark: string): Comment {
  return node.ownerDocument!.createComment(mark);
}
