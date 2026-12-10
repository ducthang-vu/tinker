// The two protocol symbols of map and flatMap. They live in their own module, so the monads can
// implement them on their classes without importing functor.ts, which imports the monads.

/** The functor protocol symbol: a value that maps itself implements a `[MAP]` method. */
export const MAP: unique symbol = Symbol.for("@tinker/functional/map");

/** The chain protocol symbol: a value that chains itself implements a `[CHAIN]` method. */
export const CHAIN: unique symbol = Symbol.for("@tinker/functional/chain");
