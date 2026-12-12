// Hydration (#432): the browser's first render adopts the nodes a server rendered, instead of
// creating its own. The view layer asks for each node where it would create one (`element`,
// `text`, `anchor`), and gets the server's node at that place when it is the same kind; where it
// is not, the hydration has failed, and the app is rendered again and swapped in
// (render-and-swap: see bootstrap).
//
// The place is a cursor over the server's nodes. The view layer opens one where it builds:
//
//   within(element, build)   the children of an adopted element (or a component's host)
//   inRegion(anchor, build)  what a block or a view container shows: the region before its anchor
//   fresh(build)             nodes that are not adopted (the content of a component, built before
//                            the component, goes to its slot as it is)
//
// What the HTML loses and the cursor needs is marked by the server (hydration-markers.ts): the
// separators between texts, the empty texts, the content of slots, and the start of each region.
// The region of an anchor is adopted with it; a region no template position reaches (a view
// container's, made after the element it follows) is set aside, for `anchorAfter`.
//
// `finish` ends the hydration once the first render has settled: every server node must have been
// adopted, or the hydration fails there too.
//
// A difference inside a region (the views of a block or a view container) is that region's alone:
// from there on, what is built in it is created, not adopted, and once the hydration ends the
// server's nodes in it that were not adopted are removed. Only that region is rendered again; the
// rest of the page keeps its nodes. This covers views added while the page hydrates (a list that
// grows), and a block the browser renders differently. A difference outside any region still fails
// the hydration, and the app is rendered again.

import { InjectionToken } from "../../di/index.ts";
import { EMPTY_TEXT, REGION_START, SLOT_END, SLOT_START, TEXT_SEPARATOR } from "../hydration-markers.ts";

/** The DOM's node types: numbers fixed by the DOM standard, not read from a global `Node`. */
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const COMMENT_NODE = 8;

/** A place among the server's nodes: the next one to adopt, up to `end` (excluded). */
interface Cursor {
  readonly parent: Element;
  next: Node | null;
  readonly end: Node | null;
  /** For the cursor over a region: the mark that opens it and the anchor that ends it. */
  readonly region?: { readonly mark: Node; readonly anchor: Node } | undefined;
}

/** The hydration of an app's first render; one per app. */
export class Hydration {
  private active = false;
  private failure: string | undefined;
  /** Set by `start`: a hydration that has not started cannot fail. */
  private onFailure!: (reason: string) => void;
  /** Set by `start`: told when a region is rendered again on its own. */
  private onRebuilt!: (reason: string) => void;
  /** Every node the server rendered: what `finish` may remove from a region rendered again. */
  private readonly server = new WeakSet<Node>();
  /** The nodes adopted and not placed yet: their first placement is skipped (`firstPlacement`). */
  private readonly unplaced = new WeakSet<Node>();
  /** The regions rendered again: nothing more is adopted in them. */
  private readonly lost = new Set<Cursor>();
  /** The cursors inside a region rendered again, when it was: nothing more is adopted at them. */
  private readonly abandoned = new WeakSet<Cursor>();
  /** The cursors open, the innermost last; `undefined` where nodes are created, not adopted. */
  private readonly stack: (Cursor | undefined)[] = [];
  /** Every cursor opened, each checked by `finish`. */
  private readonly cursors: Cursor[] = [];
  /** The server's nodes adopted: the children of these are adopted too. */
  private readonly adopted = new WeakSet<Node>();
  /** The cursor over the region of each anchor adopted. */
  private readonly regions = new WeakMap<Node, Cursor>();
  /** The marks of the regions adopted. */
  private readonly claimed = new WeakSet<Node>();
  /** The marks of the regions a cursor went past, not adopted yet. */
  private readonly pending = new Set<Node>();
  /** Every region mark met, removed by `finish`. */
  private readonly marks: Node[] = [];

  /** Whether nodes are adopted now: started, not finished, and not failed. */
  get hydrating(): boolean {
    return this.active && this.failure === undefined;
  }

  /**
   * Starts the hydration of the app rendered into `host`, whose children are the server's.
   *
   * @param host The root's host element.
   * @param onFailure Called once, with the reason, when the hydration fails.
   * @param onRebuilt Called with the reason when a region is rendered again on its own.
   */
  start(
    host: Element,
    onFailure: (reason: string) => void,
    onRebuilt: (reason: string) => void,
  ): void {
    this.active = true;
    this.onFailure = onFailure;
    this.onRebuilt = onRebuilt;
    this.adopted.add(host);
    serverNodesOf(host, this.server);
  }

  /**
   * Whether this placement of `child` is its first since it was adopted: the node is already in
   * its place, so this one is skipped. A later one (a row moved while the page hydrates) is not.
   *
   * @param child The node placed.
   * @returns `true` once for an adopted node, while the app hydrates.
   */
  firstPlacement(child: Node): boolean {
    if (!this.active || !this.unplaced.has(child)) {
      return false;
    }
    this.unplaced.delete(child);
    return true;
  }

  /**
   * Runs `build` with a cursor over the children of `parent`, when it is adopted; otherwise its
   * nodes are created.
   *
   * @param parent The element the nodes go in.
   * @param build Builds them.
   * @returns What `build` returns.
   */
  within<T>(parent: Element, build: () => T): T {
    return this.run(this.hydrating && this.adopted.has(parent)
      ? this.open(parent, parent.firstChild, null)
      : undefined, build);
  }

  /**
   * Runs `build` with a cursor over the region of `anchor`, when it was adopted with one;
   * otherwise its nodes are created.
   *
   * @param anchor The anchor of a block or a view container.
   * @param build Builds what it shows.
   * @returns What `build` returns.
   */
  inRegion<T>(anchor: Node, build: () => T): T {
    return this.run(this.hydrating ? this.regions.get(anchor) : undefined, build);
  }

  /**
   * Runs `build` with no cursor: its nodes are created.
   *
   * @param build Builds them.
   * @returns What `build` returns.
   */
  fresh<T>(build: () => T): T {
    return this.run(undefined, build);
  }

  /**
   * The element `name` at the cursor, adopted, or the one `create` makes.
   *
   * @param name The element's tag name.
   * @param create Creates it, where nothing is adopted.
   * @returns The element.
   */
  element(name: string, create: () => Element): Element {
    const cursor = this.top();
    if (cursor === undefined) {
      return create();
    }
    this.skipRegions(cursor);
    const node = this.at(cursor);
    if (node?.nodeType === ELEMENT_NODE && (node as Element).localName === name.toLowerCase()) {
      return this.adopt(cursor, node) as Element;
    }
    return this.mismatch(cursor, `<${name.toLowerCase()}>`, create);
  }

  /**
   * The text at the cursor, adopted, or the one `create` makes. An empty text, which the HTML
   * does not hold, takes the place of its mark.
   *
   * @param value The text a static text holds, which the server's must equal; `undefined` for a
   *   bound text, whose binding writes the browser's value.
   * @param create Creates the text, where nothing is adopted.
   * @returns The text.
   */
  text(value: string | undefined, create: () => Text): Text {
    const cursor = this.top();
    if (cursor === undefined) {
      return create();
    }
    this.skipRegions(cursor);
    if (isComment(this.at(cursor), TEXT_SEPARATOR)) {
      this.dropMark(cursor);
    }
    const node = this.at(cursor);
    if (isComment(node, EMPTY_TEXT)) {
      const text = create();
      cursor.parent.insertBefore(text, node);
      this.dropMark(cursor);
      this.adopted.add(text);
      this.unplaced.add(text);
      return text;
    }
    if (node?.nodeType === TEXT_NODE && (value === undefined || (node as Text).data === value)) {
      return this.adopt(cursor, node) as Text;
    }
    return this.mismatch(cursor, value === undefined ? "a text" : `the text "${value}"`, create);
  }

  /**
   * The anchor at the cursor, adopted with its region, or the one `create` makes.
   *
   * @param create Creates the anchor, an empty comment, where nothing is adopted.
   * @returns The anchor.
   */
  anchor(create: () => Comment): Comment {
    const cursor = this.top();
    if (cursor === undefined) {
      return create();
    }
    const mark = this.at(cursor);
    const anchor = isComment(mark, REGION_START) ? closerOf(mark!) : undefined;
    if (anchor === undefined) {
      return this.mismatch(cursor, "the start of a region", create);
    }
    this.claim(mark!, anchor);
    cursor.next = anchor.nextSibling;
    return anchor as Comment;
  }

  /**
   * Renders the region of `anchor` fresh, without a warning: what is built in it is created, and
   * the server's nodes in it are removed once the page has hydrated. For a `@browser` block, whose
   * server render is its placeholder. Nothing happens for an anchor that has no region.
   *
   * @param anchor The block's anchor, adopted with its region or created.
   */
  replaceRegion(anchor: Node): void {
    const region = this.regions.get(anchor);
    if (region !== undefined) {
      this.lose(region, "", false);
    }
  }

  /**
   * Gives `anchor`, made before the nodes in front of it were built, the server's region at the
   * cursor: it takes the place of the region's own anchor, and the views in the region are
   * adopted as usual. A `<tk-container>`'s anchor is made first, for its directives, and its
   * region follows its content.
   *
   * @param anchor The anchor, not in the page yet.
   */
  adoptAnchor(anchor: Node): void {
    const cursor = this.top();
    if (cursor === undefined) {
      return;
    }
    const mark = this.at(cursor);
    const closer = isComment(mark, REGION_START) ? closerOf(mark!) : undefined;
    if (closer === undefined) {
      this.differs(`expected the start of a region in <${cursor.parent.localName}>, `
        + `found ${describe(mark)}`);
      return;
    }
    cursor.parent.replaceChild(anchor, closer);
    this.server.add(anchor);
    this.claim(mark!, anchor);
    cursor.next = anchor.nextSibling;
  }

  /**
   * The anchor of the view container after `element`, adopted with its region, or the one
   * `create` makes. A view container is made after its element is built, so its region is not at
   * a cursor: it is right after the element.
   *
   * @param element The element the view container follows.
   * @param create Creates the anchor, where nothing is adopted.
   * @returns The anchor.
   */
  anchorAfter(element: Element, create: () => Comment): Comment {
    if (!this.hydrating || !this.adopted.has(element)) {
      return create();
    }
    const mark = element.nextSibling;
    const anchor = isComment(mark, REGION_START) && !this.claimed.has(mark!)
      ? closerOf(mark!)
      : undefined;
    if (anchor === undefined) {
      this.differs(`expected the view container after <${element.localName}>, found ${describe(mark)}`);
      return create();
    }
    this.claim(mark!, anchor);
    return anchor as Comment;
  }

  /**
   * Puts `nodes`, the content a `<slot>` shows, in place of the server's content of that slot.
   * The content is built before its component, so it is not adopted.
   *
   * @param nodes The content, built.
   * @returns The same nodes, now at the slot's place.
   */
  slot(nodes: Node[]): Node[] {
    const cursor = this.top();
    if (cursor === undefined) {
      return nodes;
    }
    const start = this.at(cursor);
    const end = isComment(start, SLOT_START) ? slotEndOf(start!) : undefined;
    if (end === undefined) {
      return this.mismatch(cursor, "the content of a <slot>", () => nodes);
    }
    for (const node of nodes) {
      cursor.parent.insertBefore(node, start);
    }
    cursor.next = end.nextSibling;
    removeRange(start!, end);
    return nodes;
  }

  /**
   * Ends the hydration: the first render has settled. Every server node must have been adopted,
   * and the region marks are removed.
   *
   * @returns The reason the hydration failed, or `undefined` when it did not.
   */
  finish(): string | undefined {
    if (this.hydrating) {
      // A region whose views the browser did not all render is rendered again on its own.
      this.cursors
        .filter((cursor) => cursor.region !== undefined && !this.lost.has(cursor))
        .forEach((cursor) => {
          this.skipClaimed(cursor);
          if (cursor.next !== cursor.end) {
            this.lose(cursor, `the server rendered ${describe(cursor.next)} in a block, which the `
            + "browser did not render");
          }
        });
      this.lost.forEach((region) => this.removeServerNodes(region.region!));
      for (const cursor of this.cursors) {
        if (cursor.region !== undefined || this.abandoned.has(cursor)) {
          continue;
        }
        this.skipRegions(cursor);
        if (cursor.next !== cursor.end && cursor.next?.parentNode === cursor.parent) {
          this.fail(`the server rendered ${describe(cursor.next)} in <${cursor.parent.localName}>, `
            + "which the browser did not render");
          break;
        }
      }
    }
    if (this.hydrating && [...this.pending].some((mark) => mark.parentNode !== null)) {
      this.fail("the server rendered the views of a block or a view container that the browser "
        + "did not render");
    }
    if (this.failure === undefined) {
      this.marks.forEach((mark) => mark.parentNode?.removeChild(mark));
    }
    this.active = false;
    return this.failure;
  }

  private run<T>(cursor: Cursor | undefined, build: () => T): T {
    if (!this.active) {
      return build();
    }
    this.stack.push(cursor);
    try {
      return build();
    } finally {
      this.stack.pop();
    }
  }

  /** The innermost cursor, while nodes are adopted. */
  private top(): Cursor | undefined {
    const lost = this.stack.some((cursor) => cursor !== undefined && this.lost.has(cursor));
    if (!this.hydrating || lost) {
      return undefined;
    }
    return this.stack.at(-1);
  }

  private open(
    parent: Element,
    next: Node | null,
    end: Node | null,
    region?: { readonly mark: Node; readonly anchor: Node },
  ): Cursor {
    const cursor = { parent, next, end, region };
    this.cursors.push(cursor);
    return cursor;
  }

  /** The node at the cursor, or `null` past its end. */
  private at(cursor: Cursor): Node | null {
    return cursor.next === cursor.end ? null : cursor.next;
  }

  private adopt(cursor: Cursor, node: Node): Node {
    cursor.next = node.nextSibling;
    this.adopted.add(node);
    this.unplaced.add(node);
    return node;
  }

  /** Removes the mark at the cursor, and moves past it. */
  private dropMark(cursor: Cursor): void {
    const mark = cursor.next!;
    cursor.next = mark.nextSibling;
    cursor.parent.removeChild(mark);
  }

  /** Records that `mark` opens the region of `anchor`, adopted now. */
  private claim(mark: Node, anchor: Node): void {
    this.claimed.add(mark);
    this.pending.delete(mark);
    this.marks.push(mark);
    this.adopted.add(anchor);
    this.unplaced.add(anchor);
    const region = { mark, anchor };
    this.regions.set(anchor, this.open(anchor.parentElement!, mark.nextSibling, anchor, region));
  }

  /** Moves the cursor past the regions at it that were adopted. */
  private skipClaimed(cursor: Cursor): void {
    let mark = this.at(cursor);
    while (isComment(mark, REGION_START) && this.claimed.has(mark!)) {
      cursor.next = closerOf(mark!)!.nextSibling;
      mark = this.at(cursor);
    }
  }

  /** Moves the cursor past the regions at it, which no template position reaches. */
  private skipRegions(cursor: Cursor): void {
    let mark = this.at(cursor);
    while (isComment(mark, REGION_START)) {
      const anchor = closerOf(mark!);
      if (anchor === undefined) {
        return;
      }
      if (!this.claimed.has(mark!)) {
        this.pending.add(mark!);
        this.marks.push(mark!);
      }
      cursor.next = anchor.nextSibling;
      mark = this.at(cursor);
    }
  }

  /** Records that the server's node at the cursor is not `expected`, and creates the node. */
  private mismatch<T>(cursor: Cursor, expected: string, create: () => T): T {
    // Past the end of a block's views: the browser shows more of them (a list that grew), which
    // is no difference to report.
    const added = cursor.region !== undefined && this.at(cursor) === null;
    this.differs(`expected ${expected} in <${cursor.parent.localName}>, `
      + `found ${describe(this.at(cursor))}`, !added);
    return create();
  }

  /**
   * Records a difference: the region being built is rendered again on its own, or, outside any
   * region, the hydration fails.
   */
  private differs(reason: string, report = true): void {
    const index = this.stack.map((cursor) => cursor?.region !== undefined)
      .lastIndexOf(true);
    if (index === -1) {
      this.fail(reason);
      return;
    }
    this.stack.slice(index)
      .forEach((cursor) => cursor !== undefined && this.abandoned.add(cursor));
    this.lose(this.stack[index]!, reason, report);
  }

  /** Renders the region of `cursor` again on its own: nothing more is adopted in it. */
  private lose(cursor: Cursor, reason: string, report = true): void {
    this.lost.add(cursor);
    this.abandoned.add(cursor);
    if (report) {
      this.onRebuilt(reason);
    }
  }

  /** Removes the server's nodes in `region` that were not adopted, at any depth. */
  private removeServerNodes(region: { readonly mark: Node; readonly anchor: Node }): void {
    const removeIn = (first: Node | null, end: Node | null): void => {
      let node = first;
      while (node !== null && node !== end) {
        const next: Node | null = node.nextSibling;
        if (this.server.has(node) && !this.adopted.has(node)) {
          node.parentNode!.removeChild(node);
        } else if (node.nodeType === ELEMENT_NODE && this.adopted.has(node)) {
          removeIn(node.firstChild, null);
        }
        node = next;
      }
    };
    removeIn(region.mark.nextSibling, region.anchor);
  }

  /** Records the failure: called only while hydrating, so once. */
  private fail(reason: string): void {
    this.failure = reason;
    this.onFailure(reason);
  }
}

/** Where no hydration is wanted: it never starts, so every node is created. */
export const NO_HYDRATION = new Hydration();

/** The hydration of the app: provided by bootstrap. Without it, nothing is adopted. */
export const HYDRATION = new InjectionToken<Hydration>("HYDRATION");

/**
 * Whether `node` is a comment holding `text`.
 *
 * @param node The node, or nothing.
 * @param text The comment's text.
 * @returns `true` for such a comment.
 */
function isComment(node: Node | null | undefined, text: string): boolean {
  return node?.nodeType === COMMENT_NODE && (node as Comment).data === text;
}

/**
 * The anchor that closes the region `mark` opens: the empty comment after it, past the regions
 * nested in it.
 *
 * @param mark A region mark.
 * @returns The anchor, or `undefined` when there is none.
 */
function closerOf(mark: Node): Node | undefined {
  let depth = 0;
  for (let node: Node | null = mark; node !== null; node = node.nextSibling) {
    if (isComment(node, REGION_START)) {
      depth += 1;
    } else if (isComment(node, "")) {
      depth -= 1;
      if (depth === 0) {
        return node;
      }
    }
  }
  return undefined;
}

/**
 * The end mark of the slot content `start` opens, past the slots nested in it.
 *
 * @param start A slot's start mark.
 * @returns Its end mark, or `undefined` when there is none.
 */
function slotEndOf(start: Node): Node | undefined {
  let depth = 0;
  for (let node: Node | null = start; node !== null; node = node.nextSibling) {
    if (isComment(node, SLOT_START)) {
      depth += 1;
    } else if (isComment(node, SLOT_END)) {
      depth -= 1;
      if (depth === 0) {
        return node;
      }
    }
  }
  return undefined;
}

/**
 * Removes `start`, `end` and the nodes between them.
 *
 * @param start The first node removed.
 * @param end The last node removed, after `start` among the same siblings.
 */
function removeRange(start: Node, end: Node): void {
  const parent = start.parentNode!;
  let node: Node | null = start;
  while (node !== null) {
    const next: Node | null = node === end ? null : node.nextSibling;
    parent.removeChild(node);
    node = next;
  }
}

/**
 * A node, as a warning names it.
 *
 * @param node The node, or nothing.
 * @returns Its description.
 */
function describe(node: Node | null | undefined): string {
  if (node === null || node === undefined) {
    return "nothing";
  }
  if (node.nodeType === ELEMENT_NODE) {
    return `<${(node as Element).localName}>`;
  }
  if (node.nodeType === TEXT_NODE) {
    return `the text "${(node as Text).data.trim()
      .slice(0, 30)}"`;
  }
  return `the comment "${(node as Comment).data}"`;
}

/**
 * Adds `node`'s descendants to `server`: the nodes the server rendered.
 *
 * @param node The node whose descendants are added.
 * @param server The set they are added to.
 */
function serverNodesOf(node: Node, server: WeakSet<Node>): void {
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    server.add(child);
    serverNodesOf(child, server);
  }
}
