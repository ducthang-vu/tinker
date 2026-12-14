# Stream

A `Stream<T, R, E>` describes values that arrive later: any number of items, then one end. Nothing
happens until you run it. Each run calls the stream's source again, so a stream is a recipe, and
running it twice gives two runs. Sources: [`src/lib/types/stream/stream.ts`](../src/lib/types/stream/stream.ts)
and the operators beside it.

- [The grammar](#the-grammar)
- [Making a stream](#making-a-stream)
- [Running a stream](#running-a-stream)
- [Operators](#operators)
- [When items arrive](#when-items-arrive)
- [Errors](#errors)
- [The runtime contract](#the-runtime-contract)
- [Limits](#limits)

## The grammar

A stream delivers, in order:

```
item* end
```

- An **item** is an `Either<T, E>`. A `Right` holds a value. A `Left` holds a failure, and it is
  delivered as an item: the stream goes on. Only the source ending the stream, or the subscriber
  cancelling, stops it.
- The **end** is an `Either<R, E>`: `R` is what the stream ends with, and a `Left` means it ended
  because it failed. Nothing comes after the end.

A stream of numbers that can fail, which ends with a count, is `Stream<number, number, string>`.

## Making a stream

| Function | Gives |
|---|---|
| `Stream.fromIterable(items)` | the items of an iterable, then an end. Synchronous. |
| `Stream.from(computation)` | a stream that runs `computation` for each subscriber, with a sink to deliver items and the end |
| `Stream.hot(subscribe)` | a stream over a source that delivers whether or not anyone listens (see [Emitter](emitter.md)) |
| `Stream.end(result)` | no items, then the end `result` |
| `Stream.fail(error)` | no items, then a failed end |
| `Stream.fromEither(either)` | no items, then the end `either` |

`Stream.from` is the general one. The computation gets a `sink`: `sink.next(item)` delivers an
item, and `sink.end(result)` ends the stream, once. It may return a function that cleans up:

```ts
import { Right, Stream } from "@tinker/functional";

const countdown = Stream.from<number, void>((sink) => {
  sink.next(Right.of(2));
  sink.next(Right.of(1));
  sink.end(Right.of(undefined));
});
```

A computation that throws ends the stream with a failure, so `Stream.from` types its failure as
`E | Error`.

## Running a stream

Two functions run a stream:

- `run(stream, handlers)` gives the unwrapped values: `next` for each successful item, `ok` for the
  end when it succeeds, and `error` for any failure, of an item or of the end. Without `error`, a
  failure is reported as unhandled and the run is cancelled, so it is never lost.
- `subscribe(stream, observer)` gives the raw `Either`s: `next` receives each item as an `Either`, and
  `end` the end as an `Either`.

Both return a cancel function, which stops the run:

```ts
import { run, Stream } from "@tinker/functional";

run(Stream.fromIterable([1, 2]), { next: (n) => console.log(n) });
// logs 1, then 2: fromIterable delivers before run returns
```

## Operators

The operators take a stream and give a stream. `map`, `flatMap` and `ap` are the library's free
functions, and they act on the **items**, as an array does. The end is not mapped.

```ts
import { flatMap, map, run, Stream } from "@tinker/functional";

const doubled = map(Stream.fromIterable([1, 2]), (n: number) => n * 2);
const pairs = flatMap(Stream.fromIterable([1, 2]), (n: number) => Stream.fromIterable([n, n * 10]));
// doubled delivers 2, 4; pairs delivers 1, 10, 2, 20, in order
```

- `flatMap` replaces each item by the items of a stream, and concatenates them in order. Each inner
  stream runs to its end before the next item's starts.
- `ap` pairs every function item with every value item.

Three more operators are functions in their own modules:

- `filter(stream, keep)` keeps the items that `keep` accepts. A type guard narrows them.
- `scan(stream, step, initial)` emits each accumulated value: `step(accumulated, item)` gives the
  next one, and nothing is emitted until the first item.
- `switchMap(stream, f)` runs a task for each item, and keeps only the newest: a task still running
  when a newer item arrives is cancelled, and reported as `Superseded`. [Task](task.md) explains the
  task.

```ts
import { filter, run, scan, Stream } from "@tinker/functional";

run(filter(Stream.fromIterable([1, 2, 3, 4]), (n) => n % 2 === 0), { next: (n) => console.log(n) });
// 2, then 4

run(scan(Stream.fromIterable([1, 2, 3]), (sum, n) => sum + n, 0), { next: (n) => console.log(n) });
// 1, 3, 6
```

## When items arrive

A stream delivers synchronously exactly when its source does. The library adds no delay.

| Source | Delivery |
|---|---|
| `fromIterable`, `end`, `fail`, `fromEither`, `succeed` | synchronous: everything before `run` returns |
| `Stream.from`, a computation that sends at once | synchronous |
| `Stream.from`, a computation that uses a timer | asynchronous: after `run` returns |
| `delay`, `fromPromise` | asynchronous |
| `Stream.hot`, `Emitter` | during the call that emits |

Operators keep the timing of their source: `map`, `filter`, `scan`, `flatMap` and `switchMap` over a
synchronous source deliver before `run` returns.

## Errors

- A computation that throws ends the stream with a `Left` holding an `Error`, and cleans up.
- A throw in a function of `map`, `flatMap` or `ap` makes that item a failure, and the stream goes on.
- A throw in an observer's handler is the observer's bug, not a failure of the stream. Its run is
  cancelled, the source is cleaned up, and the exception is reported as unhandled. It does not reach
  the source, and other subscribers are not affected.

## The runtime contract

Four rules hold for every stream and task of the library, and the tests pin them:

- **A. Lazy and repeatable.** Nothing happens until a run. Each run calls the source again, so a
  stream can be run any number of times.
- **B. Synchronous exactly when the source is.** A stream delivers synchronously when its source
  does, as the table above shows.
- **C. Cancellation.** The source's cleanup runs once, when the run ends by its end or by a cancel,
  whichever comes first. A cancel after the end does nothing. A synchronous source cannot be stopped
  early: its items are all delivered before `run` returns.
- **D. Error propagation.** An exception in a computation is a failure of the stream. An exception in
  an observer is a bug of the observer, reported as unhandled, and never rethrown by `run`.

## Limits

- **An infinite synchronous source never ends.** `fromIterable` delivers every item before `run`
  returns, so an endless iterable hangs. Use an asynchronous or hot source to stop a stream early.
- **Only items are mapped.** No function maps the end.
- **A cancel called inside a synchronous `next` fails.** The cancel function is not returned until
  the run is over, so the call has nothing to call; use an asynchronous or hot source to stop early.
- **Each subscriber runs the source again.** For one shared source, use a hot stream and an
  [Emitter](emitter.md).
