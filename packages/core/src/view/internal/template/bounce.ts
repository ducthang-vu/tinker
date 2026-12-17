// A trampoline: runs deferred work in a loop, so the depth of a recursion is not limited by the
// call stack. A step returns a Bounce instead of calling the next step itself; the loop in
// `trampoline` runs them, and keeps the functions waiting for a value on a heap stack of its own.
// The parser (tinker-parser.ts) and the compiler's passes (compile.ts) run on it.

/**
 * The rest of a computation, as a trampoline. A step returns a Bounce instead of running
 * the next step itself, so nothing nests in the call stack:
 * - `land` is a finished value;
 * - `jump` is work still to do, as a function;
 * - `bind` is a bounce to run first, and then the function that takes its value.
 * `trampoline` runs them in a loop, and keeps the functions waiting for a value on a stack of
 * its own (the heap), so the depth of the work is not limited by the call stack.
 */
export interface Land<A> {
  readonly kind: "land";
  readonly value: A;
}

export interface Jump<A> {
  readonly kind: "jump";
  readonly next: () => Bounce<A>;
}

export interface Bind<A> {
  readonly kind: "bind";
  readonly first: Bounce<unknown>;
  /** What to do with the value `first` lands on. Its type is `bind`'s, erased here. */
  readonly after: (value: unknown) => Bounce<A>;
}

export type Bounce<A> = Land<A> | Jump<A> | Bind<A>;

export const land = <A>(value: A): Bounce<A> => ({ kind: "land", value });

export const jump = <A>(next: () => Bounce<A>): Bounce<A> => ({ kind: "jump", next });

/** The bounce that runs `first`, and then `k` on the value it lands on. */
export function bind<A, B>(first: Bounce<A>, k: (value: A) => Bounce<B>): Bounce<B> {
  return { kind: "bind", first, after: (value) => k(value as A) };
}

/** Runs `bounce` to its landing value, with the waiting functions on a stack of its own. */
export function trampoline<A>(bounce: Bounce<A>): A {
  const waiting: Array<(value: unknown) => Bounce<unknown>> = [];
  let current: Bounce<unknown> = bounce;
  for (;;) {
    if (current.kind === "bind") {
      waiting.push(current.after);
      current = current.first;
    } else if (current.kind === "jump") {
      current = current.next();
    } else {
      const after = waiting.pop();
      if (after === undefined) {
        return current.value as A;
      }
      current = after(current.value);
    }
  }
}
