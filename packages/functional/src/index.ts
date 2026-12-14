// The public API of the v1 functional library: import it as `@tinker/functional`.

export { EQUALS, isEqual, equalCases, defineEquality } from "./lib/core/equality.ts";
export { MATCHABLE, match, use } from "./lib/core/match.ts";
export type { Equatable } from "./lib/core/equality.ts";
export type { Case, Matchable, EitherEffects, MaybeEffects } from "./lib/core/match.ts";
export { Right, Left, mapLeft, toError, valueOrThrow } from "./lib/types/either.ts";
export type { Either, EitherCases } from "./lib/types/either.ts";
export { createEither, sequence } from "./lib/types/either.ts";
export { Continue, Halt, OUTCOME } from "./lib/types/outcome.ts";
export type { Outcome } from "./lib/types/outcome.ts";
export {
  Some,
  None,
  fromNullable,
  getOrElse,
  getOrThrow,
  orElse,
  isSome,
  isNone,
} from "./lib/types/maybe.ts";
export type { Maybe, MaybeCases } from "./lib/types/maybe.ts";
export { createMaybe } from "./lib/types/maybe.ts";
export { map, flatMap, ap, MAP, AP, CHAIN, KIND } from "./lib/algebra/functor.ts";
export type { Kind, Kind1, KindOf, MaybeK, EitherK, StreamK, TaskK, ArrayK } from "./lib/algebra/kind.ts";
export type {
  Functor,
  Apply,
  Applicative,
  Monad,
  Chain,
  MapFn,
  EitherFlatMapFn,
  MaybeFlatMapFn,
} from "./lib/algebra/functor.ts";
export {
  Stream,
  run,
  subscribe,
} from "./lib/types/stream/stream.ts";
export type {
  Cancel,
  StreamComputation,
  StreamHandlers,
  StreamObserver,
  StreamSink,
} from "./lib/types/stream/stream.ts";
export { pipe, flow, partial, memoise } from "./lib/function.ts";
export {
  fold,
  sumMonoid,
  productMonoid,
  safeIntegerSumMonoid,
  safeIntegerProductMonoid,
  stringMonoid,
  arrayMonoid,
  allMonoid,
  anyMonoid,
  firstMonoid,
  lastMonoid,
} from "./lib/algebra/monoid.ts";
export type { Monoid, Semigroup } from "./lib/algebra/monoid.ts";
export { Emitter } from "./lib/types/stream/emitter.ts";
export {
  type Task,
  type TaskComputation,
  type TaskHandlers,
  TimeoutError,
  delay,
  fail,
  fromComputation,
  fromPromise,
  succeed,
  createTask,
  timeout,
  toPromise,
} from "./lib/types/stream/task.ts";
export { switchMap, Superseded } from "./lib/types/stream/switch-map.ts";
export { scan } from "./lib/types/stream/scan.ts";
export { filter } from "./lib/types/stream/filter.ts";
export type { Switched } from "./lib/types/stream/switch-map.ts";
export { Iso, Lens, Prism, Optional, Traversal, compose } from "./lib/optics/optics.ts";
export type { Optic, Traverse } from "./lib/optics/optics.ts";
export { prop, at, entry, some, right, left, each, values } from "./lib/optics/accessors.ts";
export { path, follow, parentOf, present, optic } from "./lib/optics/path.ts";
export type { Path, PathBrand, PathKind } from "./lib/optics/path.ts";
