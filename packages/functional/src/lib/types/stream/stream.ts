// Stream<T, R, E>: many items, later, then an end. A stream delivers items, then ends:
//
//   item* end
//
// - An item is an `Either<T, E>`: a failure is a value, and it does NOT end the stream. Only two
//   things end a subscription: the source ending the stream, or the subscriber cancelling.
// - The end is an `Either<R, E>`: `R` is what the stream ends with, or a `Left` when it ended
//   because it failed. After it, nothing more is delivered.
// - Cancelling is silent: after it, no item and no end arrives. The `next` handler gets `cancel` as
//   its second argument, so a handler can stop the run while the source is still delivering. A
//   synchronous source (such as `fromIterable`) stops at its next item, and so does a stream built
//   on it by `map`, `flatMap`, `ap`, `filter`, `scan` or `switchMap` does too.
//   Except: under more than 32 nested `flatMap`s, a cancel does not stop an endless source.
//   See docs/stream.md, Limits. The cancel
//   function returned by `subscribe` is not returned until the source has started, so a handler
//   that runs during that start uses the `cancel` it was given.
//
// The monad is on the ITEMS, as for an array: `map` maps each item, `flatMap` replaces each item
// by the items of a stream and concatenates them in order, and `ap` pairs every function item with
// every value item. A failed item (a Left) passes through unchanged and the stream goes on. A
// function that throws makes its item a failure. The end is the end of the stream `flatMap` and
// `ap` are called on: the next stream's own end is not kept, but a failure that ends it ends the
// result as a failed item. No function of the package maps the end.
//
// Streams are cold: nothing happens until `subscribe` (or `run`), and each subscriber starts its
// own run. A hot source (values happen whether or not anyone listens) is `Stream.hot`.
//
// Errors. An exception thrown by a computation ends the stream with a Left holding an Error, and
// the run's cleanup runs once. An exception thrown by the function of `map`, `flatMap` or `ap`
// makes that item a Left holding an Error: the stream goes on. Nothing is delivered after an end
// or a cancel. An exception thrown by an observer is not a stream error. Its run is cancelled, so
// the source stops and is cleaned up, and the exception is reported as unhandled (unhandled.ts).
// It reaches neither the source nor the caller of `subscribe`. Other subscribers are unaffected.
// A cold stream's failure reaches only its own subscriber; a hot stream's failure reaches every
// subscriber. An asynchronous source must end with `sink.end(Left(...))` for its own failures: an
// exception in its timer or event callback, outside its computation, is not caught.
// Timing. A stream delivers synchronously exactly when its source does. The library adds no delay.
//
//   source                                            delivery
//   fromIterable, end, fail, succeed                  synchronous: all before `subscribe` returns
//   Stream.from, computation that sends at once       synchronous
//   Stream.from, computation that uses a timer        asynchronous: after `subscribe` returns
//   delay, fromPromise                                asynchronous
//   Stream.hot, Emitter                               during the call that emits
//
// Operators inherit the timing of their source: map, filter, scan, flatMap and switchMap over a
// synchronous source deliver before `subscribe` returns. In a mixed chain, each step delivers as
// its own source does: a synchronous first step's items come at once, and the end comes when the
// later step ends. An emit made inside a handler of a hot source is queued until the current item
// is delivered, and still happens before the outer emit returns.
//
//   const upload = Stream.from<number, Response>((sink) => { ... });
//   run(upload, { next: showProgress, ok: showResult, error: showError });

import { attempt, Left, Right, toError, type Either } from "../either.ts";
import { type Chain, CHAIN, flatMap, type Functor, MAP, AP } from "../../algebra/functor.ts";
import { match, use } from "../../core/match.ts";
import { Queue } from "./queue.ts";
import { reportUnhandled } from "./unhandled.ts";
import type { StreamK } from "../../algebra/kind.ts";
import { KIND } from "../../algebra/symbols.ts";

/** Stops a running stream or task. Calling it after the end does nothing. */
export type Cancel = () => void;

/** What a stream's source calls to deliver items and to end. */
export interface StreamSink<T, R, E> {
  /** Deliver an item. Ignored after the end, or after a cancel. */
  next(item: Either<T, E>): void;
  /** End the stream. Only the first call counts; ignored after a cancel. */
  end(result: Either<R, E>): void;
}

/**
 * How a stream does its work: deliver items and end through `sink` (now, or later), and return how
 * to clean up, if there is anything to clean up. The cleanup runs once, when the run ends or is
 * cancelled, whichever comes first.
 */
export type StreamComputation<T, R, E> = (sink: StreamSink<T, R, E>) => Cancel | void;

/** What a subscriber is told. Both parts are optional. */
export interface StreamObserver<T, R, E> {
  /** Called for each item, as an Either, with `cancel` to stop the run. */
  readonly next?: (item: Either<T, E>, cancel: Cancel) => void;
  /** Called once, when the stream ends, with its result as an Either. */
  readonly end?: (result: Either<R, E>) => void;
}

/** What to do with a stream's values, unwrapped: see `run`. */
export interface StreamHandlers<T, R, E> {
  /** Each successful item. `cancel` stops the run; nothing is delivered after it. */
  readonly next?: (value: T, cancel: Cancel) => void;
  /** The end, if it succeeded. */
  readonly ok?: (result: R) => void;
  /**
   * Any failure, of an item or of the end. Without it, the failure is reported as unhandled, so it
   * is never silently lost, and its run is cancelled. `cancel` stops the run; after the end of the
   * stream, it does nothing.
   */
  readonly error?: (error: E, cancel: Cancel) => void;
}

/**
 * The sink of a run, with the check that the run is over (ended, or cancelled). Internal: the
 * operators of this package read it through `isClosed`, and it is not part of `StreamSink`.
 */
interface ClosableSink<T, R, E> extends StreamSink<T, R, E> {
  readonly [CLOSED]: () => boolean;
}

/** The key of the internal check that a run is over. Not exported: see `isClosed`. */
const CLOSED: unique symbol = Symbol("closed");

/**
 * Whether the run that `sink` belongs to is over: it has ended, or it was cancelled. A computation
 * that delivers many items checks it, and stops its source once it is true, so that a cancel
 * reaches a synchronous source.
 *
 * @param sink The sink a computation was given.
 * @returns True once nothing more can be delivered through `sink`.
 */
export function isClosed(sink: StreamSink<unknown, unknown, unknown>): boolean {
  return (sink as ClosableSink<unknown, unknown, unknown>)[CLOSED]();
}

/**
 * What a hot source is given: the same handlers as an observer, without `cancel`. The source does
 * not stop its own delivery; the stream does, for each observer that cancels.
 */
export type SourceObserver<T, R, E> = Omit<StreamObserver<T, R, E>, "next"> & {
  /** Called for each item, as an Either. */
  readonly next?: (item: Either<T, E>) => void;
};

/** How a stream starts a run for an observer. Kept outside the class, for `subscribe` to read. */
type Start<T, R, E> = (observer: StreamObserver<T, R, E>) => Cancel;

/**
 * A step that a map records on a stream: it takes an item (or the end) as it is, and gives the one
 * the map produces. Steps are applied in order, by `subscribe`.
 */
type Step = (value: Either<unknown, unknown>) => Either<unknown, unknown>;

/**
 * The steps recorded on a stream's items, or on its end: the newest, and the ones before it. A list
 * shared by the streams that extend it, so mapping a stream costs one node, not a copy of the list.
 */
interface Steps {
  readonly step: Step;
  readonly before: Steps | undefined;
}

/**
 * What `subscribe` needs for a stream: how its source starts, and the steps recorded on its items
 * and on its end. Recording a step, instead of subscribing to the source again, keeps a chain of
 * maps from nesting its subscriptions, so it runs at a constant depth however long it is.
 */
interface Plan {
  readonly start: Start<unknown, unknown, unknown>;
  readonly items: Steps | undefined;
}

/**
 * The plan of a stream, for `subscribe` and the operators. Set by the class's static block, so it
 * reads the private field without making it public. A private field, not a WeakMap keyed by the
 * stream: a stream is often made and dropped within one run, and a WeakMap entry per stream is slow
 * to make and to collect.
 */
let planOf: (stream: Stream<unknown, unknown, unknown>) => Plan;

/** Makes a stream from a plan, for the operators in this file. Set by the class's static block. */
let streamOfPlan: (plan: Plan) => Stream<unknown, unknown, unknown>;

/**
 * A cold stream, of items and an end. Build one with `from`, `hot`, `end`, `fail` or
 * `fromIterable`; read it with `subscribe` or `run`.
 *
 * @example
 * ```ts
 * import { run, Stream } from "@tinker/functional";
 *
 * run(Stream.fromIterable([1, 2]), { next: (n) => console.log(n) });
 * ```
 */
export class Stream<T, R = void, E = Error> implements Functor<T>, Chain<T> {
  /** The witness of this box, for the types only: a declaration with no runtime value. */
  declare readonly [KIND]: StreamK<R, E>;

  static {
    planOf = (stream) => stream.#plan;
    streamOfPlan = (plan) => new Stream(plan.start, plan.items);
  }

  /** How the stream starts a run, and the steps recorded on its items and its end. */
  readonly #plan: Plan;

  /**
   * Keeps how the stream starts a run, and the steps recorded on it, for `subscribe` to read.
   *
   * @param start How a run starts for an observer, and returns how to cancel it.
   * @param items The steps recorded on the items of the source, the newest first.
   */
  private constructor(start: Start<T, R, E>, items: Steps | undefined = undefined) {
    this.#plan = { start: start as Start<unknown, unknown, unknown>, items };
  }

  /**
   * A stream doing `computation` each time it is subscribed to. An exception the computation throws
   * becomes a failure: the stream ends with a Left holding an Error (so `E | Error`).
   *
   * @param computation How the stream delivers its items and ends, through the sink it is given.
   * @returns A cold stream that runs `computation` for each subscriber.
   */
  static from<T, R = void, E = Error>(
    computation: StreamComputation<T, R, E>,
  ): Stream<T, R, E | Error> {
    return Stream.make(computation) as Stream<T, R, E | Error>;
  }

  /**
   * A hot stream: `subscribe` registers an observer and returns how to remove it. The stream keeps
   * the grammar for each observer (items, then one end, and nothing after a cancel), whatever the
   * source does.
   *
   * @param subscribe Registers an observer with the source, and returns how to remove it.
   * @returns A hot stream over the source.
   */
  static hot<T, R, E>(
    subscribe: (observer: SourceObserver<T, R, E>) => Cancel,
  ): Stream<T, R, E | Error> {
    return new Stream<T, R, E | Error>((observer) => {
      let stopped = false;
      let removeFromSource: Cancel | undefined;
      let removed = false;
      // The source's remove function runs once: when the run ends, by its end or a cancel. If the
      // source ends while `subscribe` is still running, it runs as soon as `subscribe` returns.
      const removeOnce = () => {
        if (!removed && removeFromSource !== undefined) {
          removed = true;
          removeFromSource();
        }
      };
      const cancel: Cancel = () => {
        stopped = true;
        removeOnce();
      };
      // Whatever the source does, the observer gets the grammar: nothing after the end or a cancel,
      // and one end.
      try {
        removeFromSource = subscribe({
          next: (item) => {
            if (!stopped) {
              observer.next?.(item, cancel);
            }
          },
          end: (result) => {
            if (!stopped) {
              stopped = true;
              removeOnce();
              observer.end?.(result);
            }
          },
        });
      } catch (reason) {
        // A source that cannot even start fails the run, as a computation's throw does in `from`.
        // One that throws after it has ended is a bug, reported as `from` reports it.
        if (stopped) {
          reportUnhandled(reason);
        } else {
          stopped = true;
          observer.end?.(Left.of(toError(reason)) as Either<R, E | Error>);
        }
      }
      if (stopped) {
        removeOnce();
      }
      return cancel;
    });
  }

  /**
   * No items, ends with `result`.
   *
   * @param result The result the stream ends with.
   * @returns A stream with no items that ends successfully with `result`.
   */
  static end<R>(result: R): Stream<never, R, never> {
    return Stream.make((sink) => sink.end(Right.of<R, never>(result)));
  }

  /**
   * No items, ends with the failure `error`.
   *
   * @param error The failure the stream ends with.
   * @returns A stream with no items that ends with the failure `error`.
   */
  static fail<E>(error: E): Stream<never, never, E> {
    return Stream.make((sink) => sink.end(Left.of<E, never>(error)));
  }

  /**
   * The successful items, in order, then the end.
   *
   * Each run iterates `items` again: pass a re-iterable, such as an array. A one-shot iterable,
   * such as a generator, delivers its items to the first run only.
   *
   * The items are delivered before `subscribe` returns, unless a handler cancels the run first: the
   * iteration then stops at once, so an infinite iterable can be stopped by its `next` handler.
   *
   * @param items The items to deliver, in iteration order.
   * @returns A stream of the items that ends successfully once they are all delivered.
   */
  static fromIterable<T>(items: Iterable<T>): Stream<T, void, Error> {
    return Stream.make<T, void, Error>((sink) => {
      const iterator = items[Symbol.iterator]();
      // The check comes before each step, so nothing is taken from the iterable after a cancel.
      while (!sink[CLOSED]()) {
        const step = iterator.next();
        if (step.done) {
          sink.end(Right.of(undefined));
          return;
        }
        sink.next(Right.of(step.value));
      }
      iterator.return?.();
    });
  }

  /**
   * A stream from a computation that cannot fail by itself. What it throws is turned into a
   * failure by `from`, and by `map`, `flatMap` and `ap`, whose types include Error. Enforces the
   * grammar: nothing after the end, nothing after a cancel, one end.
   *
   * @param computation How the stream delivers its items and ends, through the sink it is given.
   * @returns A cold stream that runs `computation` for each subscriber, enforcing the grammar.
   */
  private static make<T, R, E>(
    computation: (sink: ClosableSink<T, R, E>) => Cancel | void,
  ): Stream<T, R, E> {
    return new Stream((observer) => {
      let finished = false;
      // An observer that throws is the observer's bug, not the stream's failure: its run ends (the
      // source is cleaned up), and the exception is reported as unhandled. It reaches neither the
      // source nor the caller of `subscribe`.
      const observe = (call: () => void) => {
        try {
          call();
        } catch (error) {
          finished = true;
          release();
          reportUnhandled(error);
        }
      };
      // The cancel the observer's `next` is given: it ends the run at once, so the source stops at
      // its next item, even when it is synchronous.
      const cancelRun: Cancel = () => {
        finished = true;
        release();
      };
      const sink: ClosableSink<T, R, E> = {
        next: (item) => {
          if (!finished) {
            observe(() => observer.next?.(item, cancelRun));
          }
        },
        end: (result) => {
          if (!finished) {
            finished = true;
            release();
            observe(() => observer.end?.(result));
          }
        },
        [CLOSED]: () => finished,
      };
      // The source's cleanup runs once, when the run is over: by its own end, or by a cancel. A
      // source that ends before its computation returns is cleaned up as soon as it returns.
      let cleanup: Cancel | void;
      let returned = false;
      let released = false;
      const release = () => {
        if (finished && returned && !released) {
          released = true;
          cleanup?.();
        }
      };
      try {
        cleanup = computation(sink);
      } catch (reason) {
        if (finished) {
          // The source's own failure after its run ended: a bug. Reported, as an observer's throw
          // is, so that `subscribe` does not throw and the failure is not silently lost.
          reportUnhandled(reason);
        } else {
          // `Error` is in E here: every computation that can throw is typed with `| Error` (see
          // `from`), and `end` cannot throw.
          sink.end(Left.of(toError(reason)) as Either<R, E>);
        }
      }
      returned = true;
      release();
      return () => {
        finished = true;
        release();
      };
    });
  }

  /**
   * Map each item. A successful item becomes `f`'s result; a failed item stays a failure; a throw
   * makes that item a failure. The end is unchanged.
   *
   * The function is recorded on the stream, not run through a new subscription, so a chain of maps
   * is one subscription, of any length.
   *
   * @param f The function applied to each successful item.
   * @returns A stream with `f`'s results in place of the items, ending as this stream does.
   */
  [MAP]<U>(f: (value: T) => U): Stream<U, R, E | Error> {
    const { start, items } = this.#plan;
    const step: Step = (item) => match<unknown, unknown, Either<unknown, unknown>>(item, {
      Right: (value) => attempt(f)(value as T),
      Left: (error) => Left.of(error),
    });
    return streamOfPlan({ start, items: { step, before: items } }) as Stream<U, R, E | Error>;
  }

  /**
   * Applies each function item of this stream to each value item of `fa`, in order: for each
   * function, the items of `fa` mapped with it. A failure in either passes through as an item.
   *
   * @param fa The stream whose items the functions are applied to.
   * @returns A stream of the applied results, ending as this stream does.
   */
  [AP]<A, B, F>(
    this: Stream<(value: A) => B, R, E>,
    fa: Stream<A, unknown, F>,
  ): Stream<B, R, E | F | Error> {
    return this[CHAIN]((f) => fa[MAP](f));
  }

  /**
   * Chain each item into a stream (the monad's bind on items): `f` is called with each successful
   * item, and that stream's items are delivered in place of it, in order. Each stream runs to its
   * end before the next item's is started. Its end is not kept, but a failed end becomes a failed
   * item. A failed item passes through as it is. A throw in `f` makes that item a failure.
   * Cancelling cancels whichever stream is running.
   *
   * @param f Makes the stream for an item.
   * @returns A stream of the items of every stream `f` made, in order, ending as this one does.
   */
  [CHAIN]<U, F>(f: (value: T) => Stream<U, unknown, F>): Stream<U, R, E | F | Error> {
    return Stream.make<U, R, E | F | Error>((sink) => {
      // The items of this stream still to be chained, in order. Items arrive while an inner stream
      // runs, and wait here until it ends.
      const pending = new Queue<Either<T, E>>();
      let busy = false;
      let stopped = false;
      let ended: Either<R, E | F | Error> | undefined;
      let cancelOuter: Cancel = () => {};
      let cancelInner: Cancel = () => {};
      // Handles the next pending item, once nothing is running. Each item is handled by its own
      // step, scheduled with `later`, so a long run of items does not nest its calls.
      const pump = (): void => {
        // Once the run is over, no item is taken: `f` is not called for it.
        if (stopped || busy || sink[CLOSED]()) {
          return;
        }
        const item = pending.take();
        if (item === undefined) {
          if (ended !== undefined) {
            sink.end(ended);
          }
          return;
        }
        use(item, {
          Left: (error) => {
            sink.next(Left.of<E | F | Error, U>(error));
            later(pump);
          },
          Right: (value) => use(attempt(f)(value), {
            Left: (error) => {
              sink.next(Left.of<E | F | Error, U>(error));
              later(pump);
            },
            Right: (inner) => {
              busy = true;
              cancelInner = subscribe(inner, {
                next: (innerItem, cancelInnerRun) => {
                  later(() => sink.next(innerItem));
                  // A cancel made downstream stops a synchronous inner stream too.
                  if (sink[CLOSED]()) {
                    cancelInnerRun();
                  }
                },
                end: (result) => later(() => {
                  busy = false;
                  use(result, {
                    Left: (error) => sink.next(Left.of<E | F | Error, U>(error)),
                    Right: () => {},
                  });
                  later(pump);
                }),
              });
            },
          }),
        });
      };
      later(() => {
        if (stopped) {
          return;
        }
        cancelOuter = subscribe(this, {
          next: (item, cancelOuterRun) => {
            later(() => {
              pending.push(item);
              pump();
            });
            // A cancel made downstream stops a synchronous source too, even an endless one.
            if (sink[CLOSED]()) {
              cancelOuterRun();
            }
          },
          end: (result) => later(() => {
            ended = result as Either<R, E | F | Error>;
            pump();
          }),
        });
      });
      return () => {
        stopped = true;
        cancelOuter();
        cancelInner();
      };
    });
  }
}

/** Work waiting for the synchronous run in progress to finish. */
const waiting = new Queue<() => void>();
let running = false;

/**
 * How many steps `later` runs inside the step that calls it, before it queues the next one. Small
 * enough that the stack stays shallow however long a chain is, and large enough that a synchronous
 * source's items reach its handlers while the source is still running, so a cancel stops it.
 */
const MAX_NESTED = 32;

/** How many steps `later` is running inside another one, now. */
let nested = 0;

/**
 * Run `work` in order with the other steps of the streams. It runs at once when nothing waits and
 * the steps are not nested too deep. Otherwise it waits until the step in progress has returned, so
 * a chain of a thousand `flatMap`s does not nest its calls on the stack: the depth is bounded, and
 * the steps beyond the bound run in the queue, in order. Outside a run, `work` runs at once, and so
 * does everything it schedules, before this returns.
 *
 * @param work The step to run after the current one.
 */
export function later(work: () => void): void {
  if (waiting.isEmpty() && nested < MAX_NESTED) {
    nested += 1;
    try {
      work();
    } finally {
      nested -= 1;
    }
    return;
  }
  waiting.push(work);
  if (!running) {
    running = true;
    try {
      for (const next of waiting.drain()) {
        next();
      }
    } finally {
      running = false;
      // A throw (an observer's bug) abandons the work still waiting, as it would unwind the stack.
      waiting.clear();
    }
  }
}

/**
 * Start the stream (each call is a new run) and tell `observer` its items and its end. Returns how
 * to cancel, after which nothing more is delivered.
 *
 * @param stream The stream to subscribe to.
 * @param observer The handlers for the items and the end.
 * @returns A function that cancels this run.
 */
export function subscribe<T, R, E>(
  stream: Stream<T, R, E>,
  observer: StreamObserver<T, R, E> = {},
): Cancel {
  const { start, items } = planOf(stream as Stream<unknown, unknown, unknown>);
  const erased = observer as StreamObserver<unknown, unknown, unknown>;
  // The recorded steps run on each item first, so a map's function runs once per subscriber, even
  // when the observer has no handler for the items.
  return start({
    next: (item, cancel) => {
      // Computed before the call: the steps run even when the observer has no handler for items.
      const mapped = applySteps(items, item);
      erased.next?.(mapped, cancel);
    },
    end: (result) => {
      erased.end?.(result);
    },
  });
}

/**
 * The value after the recorded steps: each step takes the value the one before it gave, oldest
 * first. Collected in a loop, so a long chain of maps needs no recursion.
 *
 * @param steps The steps recorded, the newest first.
 * @param value The item or the end the source delivered.
 * @returns The value after every step.
 */
function applySteps(
  steps: Steps | undefined,
  value: Either<unknown, unknown>,
): Either<unknown, unknown> {
  const newestFirst: Step[] = [];
  for (let node = steps; node !== undefined; node = node.before) {
    newestFirst.push(node.step);
  }
  return newestFirst.reduceRight((current, step) => step(current), value);
}

/**
 * Subscribe with the values unwrapped: successful items to `next`, a successful end to `ok`, any
 * failure to `error`, which, when absent, is reported as unhandled.
 *
 * @param stream The stream to run.
 * @param handlers The handlers for the unwrapped values and for failures.
 * @returns A function that cancels the run.
 */
export function run<T, R, E>(
  stream: Stream<T, R, E>,
  handlers: StreamHandlers<T, R, E> = {},
): Cancel {
  // Without an error handler the failure is thrown from the observer, so `make` reports it as
  // unhandled and cancels the run (see StreamHandlers).
  const fail = handlers.error ?? ((error: E): void => {
    throw error;
  });
  return subscribe(stream, {
    next: (item, cancel) => use(item, {
      Left: (error) => fail(error, cancel),
      Right: (value) => handlers.next?.(value, cancel),
    }),
    // The stream is over, so there is nothing to cancel: the cancel given here does nothing.
    end: (result) => use(result, {
      Left: (error) => fail(error, () => {}),
      Right: (value) => handlers.ok?.(value),
    }),
  });
}
