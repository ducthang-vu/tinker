# Task

A `Task<T, E>` is one value that arrives later, or one failure. It is a lazy, cancellable promise:
nothing starts until it runs, each run starts the work again, and a run can be cancelled. A task is
a [stream](stream.md) with exactly one item, the outcome, and then its end. Source:
[`src/lib/types/stream/task.ts`](../src/lib/types/stream/task.ts).

- [What a task is](#what-a-task-is)
- [Making a task](#making-a-task)
- [Running a task](#running-a-task)
- [Timers: `delay` and `timeout`](#timers-delay-and-timeout)
- [Promises: `fromPromise` and `toPromise`](#promises-frompromise-and-topromise)
- [Steps on a task](#steps-on-a-task)
- [Limits](#limits)

## What a task is

A promise starts its work as soon as it is made, and it cannot be cancelled. A task waits until it
is run, and the run can be stopped:

```ts
import { delay, run } from "@tinker/functional";

const cancel = run(delay(1000), { next: () => console.log("a second later") });
cancel(); // the timer is cleared: nothing is logged
```

A task's one item is its outcome: a `Right` with the value, or a `Left` with the failure. The
failure is a value, of type `E`, and it defaults to `Error`. A task never throws out of its run: a
computation that throws becomes a failure, wrapped as an `Error`.

## Making a task

| Function | Gives |
|---|---|
| `succeed(value)` | a task that succeeds with `value`. Synchronous. |
| `fail(error)` | a task that fails with `error`. Synchronous. |
| `fromComputation(computation)` | a task that runs `computation(ok, error)`, and returns how to cancel |
| `fromPromise(start)` | a task that runs the promise `start` returns, with an `AbortSignal` that is aborted on cancel |
| `delay(ms, scheduler?)` | a task that succeeds after `ms` milliseconds |

`fromComputation` is the general one. The computation calls `ok` or `error` once, now or later, and
returns a function that cancels the work, if there is any:

```ts
import { fromComputation, run } from "@tinker/functional";

const after = (ms: number, value: string) => fromComputation<string>((ok) => {
  const timer = setTimeout(() => ok(value), ms);
  return () => clearTimeout(timer);
});
```

## Running a task

`run(task, handlers)` gives the outcome unwrapped: `next` gets the value, and `error` gets a failure.
Without `error`, a failure is reported as unhandled, so it is never lost. The run returns a cancel
function:

```ts
import { run, succeed } from "@tinker/functional";

run(succeed(2), { next: (n) => console.log(n) }); // logs 2 at once
```

Each run starts the work again, so a task can be retried by running it again.

## Timers: `delay` and `timeout`

`delay(ms)` succeeds with nothing after `ms` milliseconds, and its cancel clears the timer. A delay
longer than the longest timer the platform supports is split into several timers, so it still takes
the whole time.

`timeout(task, ms)` runs `task`, and fails with a `TimeoutError` if the task takes longer than `ms`.
It cancels the task when the limit passes:

```ts
import { delay, run, succeed, timeout, TimeoutError } from "@tinker/functional";

const slow = timeout(delay(50), 10);
run(slow, { error: (error) => console.log(error instanceof TimeoutError) }); // true, after 10 ms

run(timeout(succeed("fast"), 10), { next: (value) => console.log(value) }); // "fast" at once
```

When the task and the limit finish at the same moment, the timeout wins. The limit's timer is
started before the task's, and timers due at the same time run in the order they were started. The
task's value is lost and the task is cancelled. A task that finishes even one millisecond before the
limit wins. This rule is pinned by a fake-timer test, but it depends on the platform running
equal-time timers in the order they were started, so do not build on a tie in real time.

### What a timer waits with: `TimerScheduler`

`delay(ms, scheduler)` and `timeout(task, ms, scheduler)` wait with a `TimerScheduler`, whose
`schedule(ms, action)` runs `action` once after `ms` and returns a cancel function. Without one,
they use `defaultTimerScheduler`, which waits with `setTimeout` and splits a wait longer than
`setTimeout` supports. A scheduler runs actions due at the same time in the order they were
scheduled, which the rule above relies on.

Code that waits takes a scheduler, and passes it on, so a test can give it a virtual one. In a
Tinker app, it injects `TIMER_SCHEDULER` from `@tinker/core`. A test gives it
`virtualTimers()` from `@tinker/functional/testing`, described in
[testing](testing.md#virtual-time-for-timed-code).

## Promises: `fromPromise` and `toPromise`

`fromPromise(start)` runs a promise. `start` receives an `AbortSignal`, which is aborted when the task
is cancelled, so a `fetch` can stop. A rejected promise becomes a failure, as an `Error`:

```ts
import { fromPromise, run } from "@tinker/functional";

const cancel = run(fromPromise((signal) => fetch(url, { signal })), {
  next: (response) => console.log(response.status),
  error: (error) => console.log(error.message),
});
```

`toPromise(task, signal?)` goes the other way. It runs the task when it is called, and returns a
promise of its value, rejected with its failure. A promise cannot be cancelled, so the optional
`signal` stands in: aborting it cancels the task and rejects the promise with the signal's reason.
A signal that is already aborted rejects the promise without running the task:

```ts
import { toPromise, delay } from "@tinker/functional";

const controller = new AbortController();
const waiting = toPromise(delay(1000), controller.signal);
controller.abort(new Error("stop"));
await waiting.catch((error) => console.log(error.message)); // "stop", at once
```

`toPromise` starts the task when it is called, because a promise cannot wait to be run.

## Steps on a task

`map`, `flatMap` and `ap` act on the task's value. A failure passes through. A task stays a task
through `map` and through a `flatMap` into another task, so the type does not change:

```ts
import { flatMap, map, run, succeed } from "@tinker/functional";

const next = map(succeed(2), (n: number) => n + 1);
const chained = flatMap(succeed(2), (n: number) => succeed(n * 10));
run(chained, { next: (n) => console.log(n) }); // 20
```

A `filter`, a `scan`, or a `flatMap` into a stream that is not a task can change the number of
items, so the result is a `Stream`, not a `Task`.

## Limits

- **A failure is a value, not a throw.** It goes to `error`. Without an `error` handler, it is
  reported as unhandled.
- **Cancelling after the task has finished does nothing.** There is no work left to stop.
- **When a timeout and the task finish at the same moment, the timeout wins.** See
  [Timers](#timers-delay-and-timeout) for why, and for the one caveat.
- **`toPromise` runs the task at once.** Running it later means calling `toPromise` later.
