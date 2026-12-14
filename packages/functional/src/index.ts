// The public API of the v1 functional library: import it as `@tinker/functional`.

export { EQUALS, isEqual, equalCases, defineEquality } from "./lib/monad/monad.ts";
export { MATCHABLE, match, use } from "./lib/match/match.ts";
export type { Equatable } from "./lib/monad/monad.ts";
export type { Case, Matchable, EitherEffects, MaybeEffects } from "./lib/match/match.ts";
export { Right, Left, mapLeft, toError, valueOrThrow } from "./lib/monad/either.ts";
export type { Either, EitherCases } from "./lib/monad/either.ts";
export { createEither } from "./lib/monad/either.ts";
export { Continue, Halt, OUTCOME } from "./lib/monad/outcome.ts";
export type { Outcome } from "./lib/monad/outcome.ts";
export {
  Some,
  None,
  fromNullable,
  getOrElse,
  getOrThrow,
  orElse,
  isSome,
  isNone,
} from "./lib/monad/maybe.ts";
export type { Maybe, MaybeCases } from "./lib/monad/maybe.ts";
export { createMaybe } from "./lib/monad/maybe.ts";
export { map, flatMap, ap, sequence, MAP, AP, CHAIN, KIND } from "./lib/functor/functor.ts";
export type { Kind, Kind1, KindOf, MaybeK, EitherK, StreamK, TaskK, ArrayK } from "./lib/functor/kind.ts";
export type {
  Functor,
  Apply,
  Applicative,
  Monad,
  Chain,
  MapFn,
  EitherFlatMapFn,
  MaybeFlatMapFn,
} from "./lib/functor/functor.ts";
export {
  Stream,
  run,
  subscribe,
} from "./lib/stream/stream.ts";
export type {
  Cancel,
  StreamComputation,
  StreamHandlers,
  StreamObserver,
  StreamSink,
} from "./lib/stream/stream.ts";
export { pipe, flow, partial, memoise } from "./lib/function.ts";
export { Emitter } from "./lib/stream/emitter.ts";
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
} from "./lib/stream/task.ts";
export { switchMap, Superseded } from "./lib/stream/switch-map.ts";
export { scan } from "./lib/stream/scan.ts";
export { filter } from "./lib/stream/filter.ts";
export type { Switched } from "./lib/stream/switch-map.ts";
export { Iso, Lens, Optional, compose } from "./lib/optics/optics.ts";
export type { Optic } from "./lib/optics/optics.ts";
export { prop, at, byKey } from "./lib/optics/accessors.ts";
export { path, follow, parentOf, present, optic } from "./lib/optics/path.ts";
export type { Path, PathBrand, PathKind } from "./lib/optics/path.ts";
