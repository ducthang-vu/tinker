// Internal to the optics: the parts of a traversal, collected in constant time per part. A
// traversal builds a linked list of its parts through the applicative, and reads it back into
// an array once.
// builds a linked list of its parts through the applicative, and reads it back into an array once.
// Joining by array spreads would copy the whole list at every part, which is quadratic on long
// lists.

import type { Applicative } from "../algebra/functor.ts";
import type { Kind, Kind1 } from "../algebra/kind.ts";

/** A cell of a linked list: a part, and the cells after it, or none. */
export interface Cell<A> {
  /** The part in this cell. */
  readonly head: A;
  /** The cells after it; `undefined` at the end. */
  readonly tail: Cell<A> | undefined;
}

/**
 * A list of one part.
 *
 * @param head The part.
 * @returns The one-cell list.
 */
export function cell<A>(head: A): Cell<A> {
  return { head, tail: undefined };
}

/**
 * `front` followed by `back`. It copies the cells of `front` only, so joining a single part costs
 * constant time.
 *
 * @param front The cells to put first.
 * @param back The cells to put after them.
 * @returns The joined list.
 */
export function joined<A>(
  front: Cell<A> | undefined,
  back: Cell<A> | undefined,
): Cell<A> | undefined {
  return front === undefined ? back : { head: front.head, tail: joined(front.tail, back) };
}

/**
 * The parts of a list, in order.
 *
 * @param cells The list to read.
 * @returns Its parts, in order; empty for an empty list.
 */
export function cellsToArray<A>(cells: Cell<A> | undefined): readonly A[] {
  const parts: A[] = [];
  for (let at = cells; at !== undefined; at = at.tail) {
    parts.push(at.head);
  }
  return parts;
}

/**
 * A traversal of a list of parts, in order, as one box of the parts' results: the effects of the
 * parts run in order, and each result keeps its position. A part's box and the rest of the list are
 * combined with `ap`, so the effects of earlier parts come first.
 *
 * @param app The applicative to visit the parts in.
 * @param f Computes the new part from each current one.
 * @param parts The parts to visit.
 * @returns The box of the new parts.
 */
export function traverseParts<F extends Kind1, A>(
  app: Applicative<F>,
  f: (part: A) => Kind<F, A>,
  parts: readonly A[],
): Kind<F, readonly A[]> {
  const consed = (head: A) => (tail: Cell<A> | undefined): Cell<A> => ({ head, tail });
  const cells = parts.reduceRight<Kind<F, Cell<A> | undefined>>(
    (rest, part) => app.ap(app.map(f(part), consed), rest),
    app.of<Cell<A> | undefined>(undefined),
  );
  return app.map(cells, cellsToArray);
}
