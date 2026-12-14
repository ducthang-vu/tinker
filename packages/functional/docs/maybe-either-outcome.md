# Maybe, Either and Outcome

A `Maybe<T>` says that a value may be missing. An `Either<T, E>` says that an operation may fail,
and gives the reason. Both are boxes with two cases, read with [`match`](protocols.md). An
`Outcome` is the protocol that a value uses to say whether a chain goes on, or stops with a reason,
so one converter can turn any such value into a `Maybe` or an `Either`. Sources:
[`src/lib/types/maybe.ts`](../src/lib/types/maybe.ts),
[`src/lib/types/either.ts`](../src/lib/types/either.ts) and
[`src/lib/types/outcome.ts`](../src/lib/types/outcome.ts).

- [Maybe: a value that may be missing](#maybe-a-value-that-may-be-missing)
- [Either: a value or a failure](#either-a-value-or-a-failure)
- [Steps: `map` and `flatMap`](#steps-map-and-flatmap)
- [Outcome: the protocol behind the converters](#outcome-the-protocol-behind-the-converters)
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
| `createEither(outcome)` | An `Either` from an outcome: a `Continue` gives a `Right`, a `Halt` a `Left`. |

## Steps: `map` and `flatMap`

`map` and `flatMap` run their step on the success case, and pass a failure through unchanged. A
pipeline of steps then reads as the success path, and a failure reaches the end as it was made:

```ts
import { flatMap, map, Right } from "@tinker/functional";

const profile = flatMap(parseId("7"), (id) => loadUser(id));  // loadUser returns an Either
const label = map(profile, (user) => user.name);
```

A step that throws is not caught. The exception goes out of `map` or `flatMap`, as it would from any
function. Catch it inside the step when a failure is expected, and return a `Left`:

```ts
import { Left, Right, toError, type Either } from "@tinker/functional";

const parseJson = (text: string): Either<unknown, Error> => {
  try {
    return Right.of(JSON.parse(text));
  } catch (error) {
    return Left.of(toError(error));
  }
};
```

`Task` and `Stream` differ here: a throw in their steps ends them with a failure instead of
escaping. See [Task](task.md) and [Stream](stream.md).

## Outcome: the protocol behind the converters

An `Outcome<T, E>` is any value that answers the question *does the chain go on, and with what?*: it
implements the `OUTCOME` symbol, and returns a `Continue` (the value) or a `Halt` (the reason).
`Continue.of(value)` and `Halt.of(reason)` build the two.

A halt is not always a failure. A redirect halts a chain on purpose. That is why the names are
*continue* and *halt*, and not success and failure.

```ts
import { Continue, createEither, createMaybe, Halt } from "@tinker/functional";

createEither(Continue.of(7));        // Right(7)
createEither(Halt.of("redirect"));   // Left("redirect")
createMaybe(Continue.of(7));         // Some(7)
createMaybe(Halt.of("redirect"));    // None: the reason is dropped
```

`createEither`, `createMaybe` and `createTask` take any outcome. A value that you define can
implement `OUTCOME`, and then the converters take it without the library knowing its type. A
library box is matched with `match` instead, as the rest of the library does.

## Which to use

- **`Maybe`** when absence is the only failure, and the reason does not matter: a lookup, a
  first match, an optional setting.
- **`Either`** when the failure carries a reason the caller acts on: a parse error, a validation
  message, an error code.
- **`Outcome`** when you write a value of your own that can continue or halt, and want it to
  convert to either of the two.

## Limits

- **`Maybe` has no `filter`.** Use a step that returns `None`, as above.
- **`map` and `flatMap` on a `Maybe` or `Either` do not catch a throw.** Catch it yourself.
- **`valueOrThrow` throws on a `Left`,** so it breaks the chain. Keep it at the edge of an API that
  cannot return an error.
