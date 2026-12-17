# Maybe and Either

A `Maybe<T>` says that a value may be missing. An `Either<T, E>` says that an operation may fail,
and gives the reason. Both are boxes with two cases, read with [`match`](protocols.md). An
Sources:
[`src/lib/types/maybe.ts`](../src/lib/types/maybe.ts) and
[`src/lib/types/either.ts`](../src/lib/types/either.ts).

- [Maybe: a value that may be missing](#maybe-a-value-that-may-be-missing)
- [Either: a value or a failure](#either-a-value-or-a-failure)
- [Steps: `map` and `flatMap`](#steps-map-and-flatmap)
- [Which to use](#which-to-use)
- [Limits](#limits)

## Maybe: a value that may be missing

A `Maybe<T>` is a `Some<T>`, holding a value, or a `None`, holding nothing. Its type says that the
value may be absent, so the code that reads it must handle both cases.

```ts
import { fromNullable, getOrElse, match, None, Some } from "@tinker/functional";

const present = Some.of(3);            // Some(3)
const absent = None.of<number>();      // None: the type argument gives the value's type

const user = fromNullable(users.get(id));  // Some(user), or None when it is null or undefined
match(user, { Some: (u) => `Hello ${u.name}`, None: () => "Who are you?" });

getOrElse(absent, 0);                  // 0
```

`fromNullable` takes a value that may be `null` or `undefined`, so it is the usual way to lift a
lookup into a `Maybe`. Its type drops those two values from the `Some`.

The helpers:

| Function | Does |
|---|---|
| `isSome(m)`, `isNone(m)` | Tell the case. Use `match` when you need the value. |
| `getOrElse(m, fallback)` | The value, or `fallback`. Its type is `T \| U`. |
| `getOrThrow(m, makeError)` | The value, or throws what `makeError()` returns. |
| `orElse(m, other)` | `m` when it is a `Some`, else `other()`. `other` runs only on `None`. |

`Maybe` has no `filter`. To drop a value, return `None` from a step:

```ts
import { flatMap, None, Some } from "@tinker/functional";

const positive = (n: number) => (n > 0 ? Some.of(n) : None.of<number>());
flatMap(Some.of(-1), positive); // None
```

## Either: a value or a failure

An `Either<T, E>` is a `Right<T, E>`, holding the success value `T`, or a `Left<E>`, holding the
failure `E`. Build one with `Right.of` and `Left.of`. Their type arguments come in different orders:
`Right.of<T, E>(value)` and `Left.of<E, T>(error)`. Give them when TypeScript cannot infer the
other side.

```ts
import { Left, match, Right, type Either } from "@tinker/functional";

const parseId = (text: string): Either<number, string> =>
  /^\d+$/.test(text) ? Right.of(Number(text)) : Left.of("not a number");

match(parseId("7"), { Right: (id) => `user ${id}`, Left: (why) => why }); // "user 7"
```

The helpers:

| Function | Does |
|---|---|
| `mapLeft(e, f)` | Changes what a `Left` holds, and leaves a `Right` alone. Data-last form: `mapLeft(f)`. |
| `valueOrThrow(e)` | The value of a `Right`. A `Left` throws its error. Use it only where no error can be returned. |
| `toError(value)` | Any thrown value, as an `Error`. |
| `attempt(f, onError?)` | Lifts a function that may throw: a `Right` of its result, or a `Left` of what it threw (an `Error`, or `onError(thrown)`). |

## Steps: `map` and `flatMap`

`map` and `flatMap` run their step on the success case, and pass a failure through unchanged. A
pipeline of steps then reads as the success path, and a failure reaches the end as it was made:

```ts
import { flatMap, map, Right } from "@tinker/functional";

const profile = flatMap(parseId("7"), (id) => loadUser(id));  // loadUser returns an Either
const label = map(profile, (user) => user.name);
```

A step that throws is not caught. The exception goes out of `map` or `flatMap`, as it would from any
function. When a failure is expected, lift the throwing function with `attempt`: write it as a
private `_f`, and export `f = attempt(_f)`. Callers then get an `Either` and never see a throw:

```ts
import { attempt, flatMap } from "@tinker/functional";

const _parseJson = (text: string): unknown => JSON.parse(text);
export const parseJson = attempt(_parseJson);  // (text) => Either<unknown, Error>

const value = flatMap(readText(), parseJson);
```

`attempt` takes an optional `onError` that turns the thrown value into the `Left`'s error, so the
`Left` can keep a typed error:

```ts
const parseId = attempt(_parseId, (thrown) => new InvalidId(String(thrown)));  // Either<Id, InvalidId>
```

`Task` and `Stream` differ here: a throw in their steps ends them with a failure instead of
escaping. See [Task](task.md) and [Stream](stream.md).

## Which to use

- **`Maybe`** when absence is the only failure, and the reason does not matter: a lookup, a
  first match, an optional setting.
- **`Either`** when the failure carries a reason the caller acts on: a parse error, a validation
  message, an error code.

## Limits

- **`Maybe` has no `filter`.** Use a step that returns `None`, as above.
- **`map` and `flatMap` on a `Maybe` or `Either` do not catch a throw.** Catch it yourself.
- **`valueOrThrow` throws on a `Left`,** so it breaks the chain. Keep it at the edge of an API that
  cannot return an error.
