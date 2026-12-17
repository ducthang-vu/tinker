# @tinker/functional

The functional library of Tinker: values that say in their type what may be missing, what may
fail, and what comes later, and optics to read and write a part of an immutable value. It has no
dependency, and the rest of Tinker is built on it.

```ts
import { fromNullable, map, match } from "@tinker/functional";

const name = map(fromNullable(users.get(id)), (user) => user.name);
match(name, { Some: (n) => `Hello ${n}`, None: () => "Who are you?" });
```

- [What is in it](#what-is-in-it)
- [Maybe and Either](#maybe-and-either)
- [Task, Stream and Emitter](#task-stream-and-emitter)
- [Function helpers](#function-helpers)
- [Optics](#optics)
- [Testing](#testing)
- [Known gaps](#known-gaps)

Detailed docs:

- [Algebra: semigroup, monoid, functor, applicative and monad, and how they relate](docs/algebra.md)
- [Functor: `map`, `flatMap`, `ap`, and custom functors and monads](docs/functor.md)
- [Applicative and monad: the operations, the dictionaries and the laws](docs/applicative-and-monad.md)
- [Monoid and semigroup: joining values, and `fold`](docs/monoid.md)
- [Maybe and Either: a value that may be missing, or a failure](docs/maybe-either-outcome.md)
- [Protocols: `match`, `use` and equality](docs/protocols.md)
- [Stream: the grammar, running, the operators and the runtime contract](docs/stream.md)
- [Task: one value later, cancellable](docs/task.md)
- [Emitter: a hot stream with an owner](docs/emitter.md)
- [Optics: reading and writing a part of a value](docs/optics.md)
- [Testing: checking the laws of your own types](docs/testing.md)

## What is in it

| Area | Exports | Source |
|---|---|---|
| A value that may be missing | `Maybe`: `Some`, `None`, `fromNullable`, `getOrElse`, `orElse`, … | [`src/lib/types/maybe.ts`](src/lib/types/maybe.ts) |
| A value or a failure | `Either`: `Right`, `Left`, `mapLeft`, `valueOrThrow`, … | [`src/lib/types/either.ts`](src/lib/types/either.ts) |
| Reading a case | `match`, `use`, `isEqual` | [`src/lib/core/match.ts`](src/lib/core/match.ts), [`src/lib/core/equality.ts`](src/lib/core/equality.ts) |
| Steps on any of them | `map`, `flatMap`, `ap`, `sequence` | [`src/lib/algebra/functor.ts`](src/lib/algebra/functor.ts), [`src/lib/types/either.ts`](src/lib/types/either.ts) |
| One value later | `Task`: `succeed`, `fail`, `fromPromise`, `delay`, `timeout`, `toPromise` | [`src/lib/types/stream/task.ts`](src/lib/types/stream/task.ts) |
| Many values later | `Stream`, `run`, `subscribe`, `Emitter`, `switchMap` | [`src/lib/types/stream/`](src/lib/types/stream/) |
| Plain functions | `pipe`, `flow`, `partial`, `memoise` | [`src/lib/function.ts`](src/lib/function.ts) |
| A part of a value | `Lens`, `Optional`, `Iso`, `compose`, `prop`, `at`, `entry`, `path`, `follow`, `present`, `parentOf`, `optic` | [`src/lib/optics/`](src/lib/optics/README.md) |
| Law checkers | `functorLaws`, `chainLaws`, `monadLaws`, `isoLaws`, `lensLaws`, `optionalLaws` | [`src/lib/testing/laws.ts`](src/lib/testing/laws.ts) |
| Time | `TimerScheduler`, `defaultTimerScheduler`; `virtualTimers` for tests | [`src/lib/types/stream/timers.ts`](src/lib/types/stream/timers.ts), [`src/lib/testing/virtual-timers.ts`](src/lib/testing/virtual-timers.ts) |

The public API is listed in [`src/public_api.ts`](src/public_api.ts), imported as
`@tinker/functional`. The law checkers are listed in
[`src/testing/public_api.ts`](src/testing/public_api.ts), imported as `@tinker/functional/testing`. Each
source file opens with a comment on what it is for and the rules it follows, and every export has
a doc comment with an example.

## Maybe and Either

A `Maybe<T>` is a `Some` holding a value, or a `None`. An `Either<T, E>` is a `Right` holding a
success, or a `Left` holding the other case, usually an error. Read either one only with `match`
(for a value) or `use` (for effects):

```ts
import { Left, match, Right, type Either } from "@tinker/functional";

const parseId = (text: string): Either<number, string> =>
  /^\d+$/.test(text) ? Right.of(Number(text)) : Left.of("not a number");

match(parseId("7"), { Right: (id) => `user ${id}`, Left: (why) => why }); // "user 7"
```

`map` and `flatMap` run their step on a `Some` or a `Right`, and skip a `None` or a `Left`, so a
pipeline reads as the success path. Lookups that may find nothing return a `Maybe`, and operations
that may fail return an `Either` (see `CONVENTIONS.md` at the root of the repository).

## Task, Stream and Emitter

A `Stream<T, R, E>` delivers items, then ends with an `Either<R, E>`. It is cold: nothing happens
until `run` or `subscribe`. A `Task<T, E>` is a stream with no items: one value later, or a
failure, which can be cancelled.

```ts
import { flatMap, fromPromise, run } from "@tinker/functional";

const cancel = run(
  flatMap(fromPromise((signal) => fetch(url, { signal })), (response) =>
    fromPromise(() => response.json())),
  { ok: render, error: showError },
);
```

An `Emitter` is the owner's side of a hot stream: the owner calls `emit`, and hands out only its
`stream`. `switchMap` runs a task for each item of a stream, and cancels the previous one.

## Function helpers

`pipe(value, f, g)` is `g(f(value))`, and `flow(f, g)` is the function doing it. `partial` fixes the
first arguments of a function. `memoise` keeps the last result of a pure function.

## Optics

An optic reads one part of an immutable value, and writes it back by returning a new value that
shares everything it did not touch. Setting a part to the value it already holds returns the same
value, so a signal holding it sees no change.

```ts
import { compose, prop } from "@tinker/functional";

const city = compose(prop<User>()("address"), prop<Address>()("city"));
city.get(user);           // "Paris"
city.set("Rome", user);   // a new user, with a new address
```

A path builds the same optic by naming keys: `optic(path<User>().address.city)`. The kinds, the
ready-made optics, composition, paths, the laws and how to write your own optic are in
[src/lib/optics/README.md](src/lib/optics/README.md).

## Testing

`@tinker/functional/testing` checks the laws of a functor, a chain, a monad, an iso, a lens and an
optional, and the monoid and semigroup laws. Each checker returns `[description, check]` pairs, so
any test framework can run them. [Testing your own types](docs/testing.md) has the details:

```ts
import { test } from "vitest";
import { monadLaws } from "@tinker/functional/testing";

for (const [description, check] of monadLaws(myMonad)) {
  test(description, check);
}
```

`EDGE_VALUES` lists the values every law is checked on: zeros, `NaN`, empty strings, `null`,
`undefined`, empty and sparse arrays, maps, sets, symbols and functions.

`virtualTimers()` is a `TimerScheduler` on a virtual clock that a test moves with `advanceBy`:
`delay` and `timeout` take it, so timed code runs at once, without fake timers. See
[virtual time](docs/testing.md#virtual-time-for-timed-code).

## Known gaps

The open gaps of this package, and what would close each, are in [IMPROVEMENTS.md](IMPROVEMENTS.md).
