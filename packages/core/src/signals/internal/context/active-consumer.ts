// The global "who is reading right now?".
//
// While a consumer (such as a computed or a watch) runs, it is the active
// consumer. Every producer read during that time links itself to it.

import { Context } from "../../../utils/context.ts";
import { UntrackedInComputedError } from "../errors.ts";
import type { Consumer } from "../types.ts";

/** The consumer that is reading right now, or `null`. */
export const activeConsumer = new Context<Consumer | null>(null);

/**
 * Run `fn` with no active consumer, and return its result. Nothing read
 * inside becomes a dependency of the surrounding consumer. The previous
 * active consumer is restored afterwards, even if `fn` throws.
 *
 * Not allowed inside a computed (a consumer that forbids writes): a computed must depend on
 * every signal it reads, or its cached value goes stale. Throws `UntrackedInComputedError`.
 */
export function untracked<T>(fn: () => T): T {
  if (activeConsumer.get()?.allowWrites === false) {
    throw new UntrackedInComputedError();
  }
  return activeConsumer.run(null, fn);
}

/**
 * Method decorator: while the method runs, `this` is the active consumer.
 * The previous one is restored afterwards, even if the method throws.
 */
export function tracked<This extends Consumer, Args extends unknown[], Return>(
  method: (this: This, ...args: Args) => Return,
  _context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Return>,
): (this: This, ...args: Args) => Return {
  return function (this: This, ...args: Args): Return {
    return activeConsumer.run(this, () => method.call(this, ...args));
  };
}
