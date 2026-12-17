// The law checkers of @tinker/functional, for tests: functors, chains, monads, applicatives,
// semigroups, monoids and optics, and the edge values they are run on; and virtual time, a
// TimerScheduler that a test moves by hand.

export {
  applicativeLaws,
  chainLaws,
  EDGE_VALUES,
  functorLaws,
  isoLaws,
  lensLaws,
  monadLaws,
  monoidLaws,
  optionalLaws,
  prismLaws,
  semigroupLaws,
  traversalLaws,
} from "../lib/testing/laws.ts";
export type {
  ApplicativeUnderTest,
  ChainUnderTest,
  FunctorUnderTest,
  IsoUnderTest,
  LawCheck,
  LensUnderTest,
  MonadUnderTest,
  MonoidUnderTest,
  OptionalUnderTest,
  PrismUnderTest,
  SemigroupUnderTest,
  TraversalUnderTest,
} from "../lib/testing/laws.ts";
export { virtualTimers } from "../lib/testing/virtual-timers.ts";
export type { VirtualTimerScheduler } from "../lib/testing/virtual-timers.ts";
