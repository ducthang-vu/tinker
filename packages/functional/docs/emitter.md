# Emitter

An `Emitter<T, R, E>` is the owner's side of a hot stream: values happen whether or not anyone
listens, such as a click or an output of a directive. The owner holds the emitter, and emits into
it. Everyone else gets only its `stream`, which they can subscribe to, but not emit into. Source:
[`src/lib/types/stream/emitter.ts`](../src/lib/types/stream/emitter.ts).

- [What an emitter is](#what-an-emitter-is)
- [Emitting and ending](#emitting-and-ending)
- [Subscribers](#subscribers)
- [Order and re-entry](#order-and-re-entry)
- [Listeners that throw](#listeners-that-throw)
- [Limits](#limits)

## What an emitter is

A [stream](stream.md) that is cold runs its source for each subscriber. An emitter is a single source
shared by all of them: the values are emitted once, and each subscriber sees the values from the
moment it subscribed:

```ts
import { Emitter, run } from "@tinker/functional";

const selected = Emitter.create<number>();

run(selected.stream, { next: (id) => console.log("first", id) });
selected.emit(7);                                       // "first 7"
run(selected.stream, { next: (id) => console.log("second", id) });
selected.emit(8);                                       // "first 8", then "second 8"
```

The second subscriber misses the value 7: it subscribed after it was emitted.

The owner keeps the emitter. The part you hand out is `stream`, so only the owner decides what is
emitted and when it ends.

## Emitting and ending

| Method | Does |
|---|---|
| `emit(value)` | delivers a successful item to every subscriber |
| `emitError(error)` | delivers a failure as an item: the stream goes on |
| `complete(result)` | ends the stream successfully, with `result` |
| `fail(error)` | ends the stream with a failure: nothing goes on |

The end is final. After `complete` or `fail`, `emit` does nothing, and a second end is ignored:

```ts
const clicks = Emitter.create<void>();
clicks.complete(undefined);
clicks.emit(undefined);                 // ignored: the stream has ended
```

## Subscribers

A subscriber that arrives after the end is told the end at once, so a late subscriber to a finished
emitter sees only the end. A subscriber that cancels stops receiving at once, and cancelling does
nothing once the run is over:

```ts
const done = Emitter.create<number>();
done.complete(undefined);
run(done.stream, { ok: () => console.log("already over") }); // logs at once
```

## Order and re-entry

Items reach the subscribers in the order they subscribed, and each subscriber gets the items in the
order they were emitted.

When a listener emits while the emitter is delivering, the new event waits until the current one has
reached every subscriber. So no listener sees the values out of order:

```ts
const emitter = Emitter.create<number>();
run(emitter.stream, {
  next: (n) => {
    console.log("a", n);
    if (n === 1) emitter.emit(2);       // queued until 1 has reached every subscriber
  },
});
run(emitter.stream, { next: (n) => console.log("b", n) });
emitter.emit(1);
// a 1, b 1, a 2, b 2
```

The queued event still happens before the outer `emit` returns.

## Listeners that throw

A listener that throws is that listener's bug. The other listeners still run, and the exception is
reported as unhandled rather than thrown into `emit`. So the owner is never broken by a listener.

## Limits

- **An emitter is not a functor.** It has no `map`. Map its `stream` instead:

  ```ts
  import { map } from "@tinker/functional";

  const doubled = map(selected.stream, (id: number) => id * 2);
  ```

- **A late subscriber misses the items.** It gets the end, if there is one, and nothing before it.
  To keep the last value for late subscribers, the owner has to keep it.
- **The emitter cannot be restarted.** Once it has ended, it stays ended. Make a new emitter for a
  new run.
