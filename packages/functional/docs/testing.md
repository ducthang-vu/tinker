# Testing: checking the laws of your own types

The functor, monad, monoid and optic laws are rules about how a type behaves: `map` of the identity
changes nothing, `concat` regroups freely, and a lens gives back what was set. A type that breaks a
law gives wrong answers in code that relies on it, and that code may still look right. The testing
helpers check these laws on samples you choose, so you can run them in your own test suite.

```ts
import { test } from "vitest";
import { lensLaws } from "@tinker/functional/testing";
```

Every checker in `@tinker/functional/testing` returns a list of `[description, check]` pairs. A
`check` throws when its law fails, so any test framework can run it:

```ts
import { test } from "vitest";
import { EDGE_VALUES, lensLaws } from "@tinker/functional/testing";
import { prop } from "@tinker/functional";

interface Address { readonly city: string; readonly zip: string }

const city = prop<Address>()("city");

for (const [description, check] of lensLaws({
  name: "Address.city",
  optic: city,
  samples: [{ city: "Paris", zip: "75001" }],
  values: EDGE_VALUES,
})) {
  test(description, check);
}
```

Each description names the type and the law, so a failing test says what broke. The checkers do
not check the types: TypeScript does that. They check the behaviour of the values you give them.

## What each checker takes

| Checker | Checks | You give |
|---|---|---|
| `semigroupLaws`, `monoidLaws` | `concat` is associative; `empty` is its identity | `name`, `samples`, `semigroup` or `monoid`, and `equal` |
| `functorLaws` | `map` of the identity is the identity; `map` composes | `name`, `samples`, `map`, two functions `f` and `g`, and `equal` |
| `chainLaws` | `flatMap` obeys the left identity, right identity and associativity | `name`, `samples`, `values`, `of`, `flatMap`, two steps, and `equal` |
| `monadLaws` | the functor and chain laws, and the monad's `ap` | a `MonadUnderTest`: the functor and chain fields, plus `cases`, `successCase`, `caseOf`, `functions` and `ap` |
| `applicativeLaws` | `ap` identity, homomorphism, interchange and composition, and `map` is `ap` with `of` | an `ApplicativeUnderTest`: `samples`, `functions`, `values`, `of`, `map`, `ap` and `f` |
| `isoLaws` | `to` and `from` undo each other, both ways | `name`, `optic`, `samples` (wholes), `values` (parts), and `equal` |
| `lensLaws` | setting the part a whole holds returns that whole; reading after a set gives the part set; a second set replaces the first | the same as `isoLaws` |
| `optionalLaws` | the lens laws, for a part that may be missing, plus: setting a part into a whole without one returns that whole | the same as `isoLaws`; include wholes with the part and without it |
| `prismLaws` | `preview` of a built whole is the part; a whole holding a part rebuilds from it; the optional laws of its `toOptional` | the same as `optionalLaws`; include wholes with the case and without it |
| `traversalLaws` | modifying with the identity returns the same whole; `set` writes every focus and keeps their number; setting the parts a whole holds returns that whole; a second set replaces the first | the same as `isoLaws`; wholes with zero, one and several foci |

`monadLaws` needs the name of each case, and `applicativeLaws` needs the dictionary's `of`, `map` and
`ap`. The library's own tests run both on `Maybe` and `Either`: see `src/lib/types/maybe.test.ts` and
`src/lib/types/either.test.ts` for complete examples.

## Edge values

`EDGE_VALUES` is a list of values that often break code: `0`, `-0`, `NaN`, `Infinity`, the empty
string, `null`, `undefined`, an empty array, an array with a hole, a `Date`, a `Symbol`, an object
with no prototype, and an object whose `toString` throws. Use it as `values` or as part of `samples`,
so the checks run on values you did not think of. Titles that print an edge value must use
`util.inspect`, not `String(value)`: `String` throws on some of them.

## Equality

Each checker compares values with `equal`. By default it is `isEqual`, which compares records,
arrays, dates and sets by their contents, and objects by identity unless they define equality with
`defineEquality` (see [protocols](protocols.md)). Give your own `equal` when a value's equality is
not the one you want, for example to compare two records by their fields.

## A monoid

A monoid is a semigroup with an identity. `monoidLaws` checks that `concat` is associative, and that
`empty` is the identity on each sample:

```ts
import { test } from "vitest";
import { monoidLaws, EDGE_VALUES } from "@tinker/functional/testing";
import { sumMonoid } from "@tinker/functional";

for (const [description, check] of monoidLaws({
  name: "sum",
  samples: [0n, 1n, -2n, 7n],
  monoid: sumMonoid,
})) {
  test(description, check);
}
```

`samples` is used in triples, so keep it short: each triple is checked. For a `Monoid` of an
object, pass its own `equal`, so two equal totals compare as equal.

## Limits

- **A check runs on your samples, not on every value.** A law that fails only on a value you did not
  include passes. Add the values that matter for your type, and use `EDGE_VALUES` for the rest.
- **The checks do not prove a law.** They find counterexamples; a passing check is evidence, not a
  proof.
- **A check reads your functions.** A `map` that writes to a global, or that returns a new value each
  time for the same input, breaks equality, not the law.
- **Asynchronous code is checked with what it returns.** `Task` and `Stream` have their own tests in
  the package; see [task](task.md) and [stream](stream.md) for the runtime contract they follow.

## Virtual time for timed code

`virtualTimers()` gives a `TimerScheduler` on a virtual clock: it starts at 0 and moves only when the
test moves it. Pass it to `delay` and `timeout` (see [task](task.md#what-a-timer-waits-with-timerscheduler)),
or to the code under test that passes it on, then move the clock:

```ts
import { test, expect } from "vitest";
import { delay, map, run, timeout } from "@tinker/functional";
import { virtualTimers } from "@tinker/functional/testing";

test("a slow search times out", () => {
  const timers = virtualTimers();
  const search = map(delay(5000, timers), () => "results");
  const errors: unknown[] = [];
  run(timeout(search, 1000, timers), { error: (error) => errors.push(error) });

  timers.advanceBy(1000); // runs at once, with no real wait
  expect(errors)
    .toHaveLength(1);
  expect(timers.pending)
    .toBe(0); // the search was cancelled
});
```

- `advanceBy(ms)` moves the clock by `ms` and runs each action due by then, synchronously. Actions
  run in time order, and those due together in the order they were scheduled, as with `setTimeout`.
  An action that schedules another within that time sees it run in the same call. The clock only
  moves forward: a negative `ms`, or `NaN`, throws a `RangeError`.
- `flush()` runs every action, those they schedule included, and leaves the clock at the last one.
  It does not return while actions keep scheduling more.
- `now` is the virtual time, and `pending` the number of actions still waiting.

In a Tinker app, code that waits injects `TIMER_SCHEDULER` from `@tinker/core`, and a test
provides `virtualTimers()` under that token: see
[testing a Tinker app](../../../docs/testing.md#virtual-time).

It needs no fake timers from the test runner and patches no global, so the rest of the test (the
DOM, other libraries) keeps real time. Only timers are virtual: a step that waits on a Promise
(`fromPromise`) still settles in a microtask, so the test awaits it as usual.
