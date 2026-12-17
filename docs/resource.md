# Resources

A resource is a value that a loader produces, with its state, its last error, and when it
last changed. Reading it never throws: a failure is data, not an exception.

```ts
const user = resource((signal) => fetch(`/users/${id()}`, { signal }).then((r) => r.json()), {
  default: emptyUser,
});
user.value();        // the default until the first success, then the last success
user.state();        // "idle" | "loading" | "fetched" | "failed" | "written"
user.error();        // the last failure, cleared by a success or a write
user.sourced();      // false while value is the default: no load or write has supplied it
user.lastUpdated();  // when value last changed, or undefined
user.set(value);     // write a value without loading it
user.reload();       // run the loader again
```

- **The loader** returns a promise or a `Task`. A `Task` can be composed with `map` and
  `flatMap`, and its cancellation runs when the run is superseded.
- **Its reads are tracked.** When a signal it read changes, the loader runs again, and the run
  in progress is aborted, so an older result cannot overwrite a newer one.
- **A failure** changes `error` and `state`, and `value` keeps the last success.
- **A write** with `set` replaces `value`, aborts the run in progress, and makes the state
  `"written"`.
- **A lazy resource** (`lazy: true`) is `"idle"` and runs its loader only on `reload()`.
- **A loader that returns `undefined`** skips the load: nothing runs, the value is kept, and the
  state is `"idle"`.
- **`sourced`** is the fact that a load or a write has supplied a value. `state` is the last
  thing that happened, so the two answer different questions.

A template matches a resource by its state with the patterns `loading`, `failed(e)`, `empty`
and `ready(v)`: `@match user { @case loading {…} @case failed(e) {…} @case ready(v) {…} … }`.
The short form has a block for each state:
`@with (user) { @loading {…} @error (e) {…} @empty {…} @ready (v) {…} }`, where a state with no
block shows nothing. `@fetched` and `@written` can take the place of `@ready`, and every block
reads `$value` and `$error`. See [`control-flow.md`](control-flow.md#resources).

`httpResource` is a resource whose loader is a read, in `@tinker/http`: a URL, sent as a GET,
or a `GET` or `QUERY` request. See [`http.md`](http.md).

## Streams

A loader may return a `Stream` (from `@tinker/functional`) instead of a promise or a task. Its
items are values as they arrive, which suits a socket, an event source, or a streamed response:

```ts
const messages = resource(() => socketMessages, { default: [] });
```

- **Each item is the value.** A `Right` item sets `value`, clears `error`, and makes `sourced`
  true. The state stays `"loading"` while the stream runs.
- **A `Left` item** sets `error` and keeps the last value. The next `Right` item clears it.
- **The end** sets the state to `"fetched"`, when the stream ends normally, and `"failed"` with its
  error, when it ends with a `Left`. The end's value is not written.
- **A stream without items** ends with its value, as a task does: `resource(() => task)` and
  `resource(() => streamWithoutItems)` behave the same.
- **A new load cancels the stream in progress**, as it aborts a promise's run: a trigger change,
  `reload()`, and `set()` all cancel it. Items that arrive after the cancel are ignored.

To feed a resource from a callback rather than a stream, make a stream of the callback with
`Stream.hot` or `Emitter` (both in `@tinker/functional`), and return it from the loader.
Subscriptions are released when their owner goes away: a service that opens one closes it in its
`onDestroy()`.

## Two forms

A resource has two forms, and both take an options object with `default` and, optionally, `lazy`.

**With a loader only.** The loader reads the signals it needs. A change to any of them starts a new
load. It gets an `AbortSignal` as its argument, and it returns `undefined` to skip the load:

```ts
const id = signal(1);

const user = resource((abortSignal) => {
  if (id() === 0) {
    return undefined;                                   // skip: nothing runs, the value is kept
  }
  return fetch(`/users/${id()}`, { signal: abortSignal }).then((r) => r.json());
}, { default: emptyUser });
```

**With a trigger and a loader.** The trigger reads the signals and returns the request as `params`,
or `undefined` to skip the load. The loader gets `{ params, abortSignal }`, typed without
`undefined`, and reads no signals of its own. A change to what the trigger reads starts a new load:

```ts
const id = signal(1);

const user = resource(
  () => (id() === 0 ? undefined : { params: { id: id() } }),   // what a load depends on
  ({ params, abortSignal }) =>
    fetch(`/users/${params.id}`, { signal: abortSignal }).then((r) => r.json()),
  { default: emptyUser },
);
```

The trigger form makes the dependencies explicit. The loader form lets the loader decide, from the
signals it reads, whether to load.

## Mutations

A `mutation` is a write to the server: a call that changes data, not one that reads it.
It is not a resource: it is always ready, and each call is independent.

```ts
const save = mutation(
  (draft: Draft) => http.post("/todos", draft),
  { resource: todos, onSuccess: (current, created) => [...current, created] },
);

save.mutate(draft);  // starts a call; it does not wait
save.pending();      // how many calls are in flight
save.outcome();      // "none" | "succeeded" | "failed": the last call to finish
save.result();       // the last successful response, or undefined
save.error();        // the last failure, cleared by a success
save.reset();        // forget the outcome, result and error (not the calls in flight)
```

- **Calls run in parallel.** A call is not cancelled by another one. If a caller wants to
  prevent that, it checks `pending()` itself.
- **The outcome** is set by the last call to finish, whichever it was started by.
- **A failure** is a value: a mutator that throws synchronously, or rejects, sets `error`
  and `outcome` instead of throwing.
- **With `resource`**, a success updates it. With `onSuccess`, the resource takes
  `onSuccess(current, result)`; without it, the resource reloads from its loader.
  A failure leaves the resource alone.
- **The mutator** returns a promise or a `Task`, as a loader does.
