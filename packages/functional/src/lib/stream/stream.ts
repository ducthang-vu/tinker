// Stream<T, R, E>: many values, later. A stream delivers items, then ends:
//
//   item* end
//
// - An item is an `Either<T, E>`: a failure is a value, and it does NOT end the stream. Only two
//   things end a subscription: the source ending the stream, or the subscriber cancelling.
// - The end is an `Either<R, E>` too: `R` is what the stream ends with, or a `Left` when it ended
//   because it failed. After it, nothing more is delivered.
// - Cancelling is silent: after it, no item and no end arrives. A synchronous source (such as
//   `fromIterable`) delivers everything before `subscribe` returns, and the cancel function is not
//   returned until then. So a cancel made inside `next` fails in the caller's own code (a
//   ReferenceError or TypeError), and a synchronous source cannot be stopped early at all. Only an
//   asynchronous or hot source can be stopped while it is delivering.
//
// The monad is on the END, not on the items: `map` and `flatMap` transform what the stream ends
// with. Failures short-circuit, as in Either: if the stream ends with a Left, the step never runs.
//
// Streams are cold: nothing happens until `subscribe` (or `run`), and each subscriber starts its
// own run. A hot source (values happen whether or not anyone listens) is `Stream.hot`.
//
// Errors. An exception thrown by a computation, or by the function of map, flatMap, filter, scan
// or switchMap, ends the stream with a Left holding an Error, and the run's cleanup runs once. A
// Left item fails that item only: the stream goes on. Nothing is delivered after an end or a
// cancel. An exception thrown by an observer is not a stream error. Its run is cancelled, so the
// source stops and is cleaned up, and the exception is reported as unhandled (see unhandled.ts).
// It reaches neither the source nor the caller of `subscribe`. Other subscribers are unaffected. A
// cold stream's failure reaches only its own subscriber; a hot stream's failure reaches every
// subscriber. An asynchronous source must end with `sink.end(Left(...))` for its own failures: an
// exception in its timer or event callback, outside its computation, is not caught.
// Timing. A stream delivers synchronously exactly when its source does. The library adds no delay.
//
//   source                                            delivery
//   fromIterable, end, fail, fromEither, succeed      synchronous: all before `subscribe` returns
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

import { Left, Right, toError, type Either } from "../monad/either.ts";
import { type Chain, CHAIN, flatMap, type Functor, MAP, AP } from "../functor/functor.ts";
import { match, use } from "../monad/monad.ts";
import { Queue } from "./queue.ts";
import { reportUnhandled } from "./unhandled.ts";
import type { StreamK } from "../functor/kind.ts";
import { KIND } from "../functor/symbols.ts";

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
  /** Called for each item, as an Either. */
  readonly next?: (item: Either<T, E>) => void;
  /** Called once, when the stream ends, with its result as an Either. */
  readonly end?: (result: Either<R, E>) => void;
}

/** What to do with a stream's values, unwrapped: see `run`. */
export interface StreamHandlers<T, R, E> {
  /** Each successful item. */
  readonly next?: (value: T) => void;
  /** The end, if it succeeded. */
  readonly ok?: (result: R) => void;
  /**
   * Any failure, of an item or of the end. Without it, the failure is reported as unhandled, so it
   * is never silently lost, and its run is cancelled.
   */
  readonly error?: (error: E) => void;
}

/** How a stream starts a run for an observer. Kept outside the class, for `subscribe` to read. */
type Start<T, R, E> = (observer: StreamObserver<T, R, E>) => Cancel;

/**
 * A step that `map` records on the end of a stream: it takes the end as it is, and gives the end
 * the map produces. Steps are applied in order, by `subscribe`, to the end the source delivers.
 */
type EndStep = (result: Either<unknown, unknown>) => Either<unknown, unknown>;

/**
 * The steps `map` recorded on a stream's end: the newest, and the ones before it. A list shared by
 * the streams that extend it, so mapping a stream costs one node, not a copy of the list.
 */
interface Steps {
  readonly step: EndStep;
  readonly before: Steps | undefined;
}

/**
 * What `subscribe` needs for a stream: how its source starts, and the steps `map` recorded on its
 * end. Recording a step, instead of subscribing to the source again, keeps a chain of maps from
 * nesting its subscriptions, so it runs at a constant depth however long it is.
 */
interface Plan {
  readonly start: Start<unknown, unknown, unknown>;
  readonly steps: Steps | undefined;
}

/**
 * The plan of a stream, for `subscribe` and `map`. Set by the class's static block, so it reads the
 * private field without making it public. A private field, not a WeakMap keyed by the stream: a
 * stream is often made and dropped within one run, and a WeakMap entry per stream is slow to make
 * and to collect.
 */
let planOf: (stream: Stream<unknown, unknown, unknown>) => Plan;

/**
 * A cold stream, of items and an end. Build one with `from`, `hot`, `end`, `fail`, `fromEither` or
 * `fromIterable`; read it with `subscribe` or `run`.
 *
 * @example
 * ```ts
 * import { run, Stream } from "@tinker/functional";
 *
 * run(Stream.fromIterable([1, 2]), { next: (n) => console.log(n) });
 * ```
 */
export class Stream<T, R = void, E = Error> implements Functor<R>, Chain<R> {
  /** The witness of this box, for the types only: a declaration with no runtime value. */
  declare readonly [KIND]: StreamK<T, E>;

  static {
    planOf = (stream) => stream.#plan;
  }

  /** How the stream starts a run, and the end steps recorded on it. */
  readonly #plan: Plan;

  /**
   * Keeps how the stream starts a run, and the end steps recorded on it, for `subscribe` to read.
   *
   * @param start How a run starts for an observer, and returns how to cancel it.
   * @param steps The steps `map` recorded on the end of the source, the newest first.
   */
  private constructor(start: Start<T, R, E>, steps: Steps | undefined = undefined) {
    this.#plan = { start: start as Start<unknown, unknown, unknown>, steps };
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
    subscribe: (observer: StreamObserver<T, R, E>) => Cancel,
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
      // Whatever the source does, the observer gets the grammar: nothing after the end or a cancel,
      // and one end.
      try {
        removeFromSource = subscribe({
          next: (item) => {
            if (!stopped) {
              observer.next?.(item);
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
      return () => {
        stopped = true;
        removeOnce();
      };
    });
  }

  /**
   * No items, ends with `result`.
   *
   * @param result The result the stream ends with.
   * @returns A stream with no items that ends successfully with `result`.
   */
  static end<R>(result: R): Stream<never, R, never> {
    return Stream.fromEither(Right.of(result));
  }

  /**
   * No items, ends with the failure `error`.
   *
   * @param error The failure the stream ends with.
   * @returns A stream with no items that ends with the failure `error`.
   */
  static fail<E>(error: E): Stream<never, never, E> {
    return Stream.fromEither(Left.of(error));
  }

  /**
   * No items, ends with `end`: a Right succeeds, a Left fails.
   *
   * @param end The Either the stream ends with.
   * @returns A stream with no items that ends with `end`.
   */
  static fromEither<R, E>(end: Either<R, E>): Stream<never, R, E> {
    return Stream.make((sink) => sink.end(end));
  }

  /**
   * The successful items, in order, then the end.
   *
   * Each run iterates `items` again: pass a re-iterable, such as an array. A one-shot iterable,
   * such as a generator, delivers its items to the first run only.

   * The items are all delivered before `subscribe` returns, and the cancel function is not returned
   * until then, so `next` cannot cancel the run. An infinite iterable therefore never ends. A
   * stream that must stop early needs an asynchronous or hot source.
   *
   * @param items The items to deliver, in iteration order.
   * @returns A stream of the items that ends successfully once they are all delivered.
   */
  static fromIterable<T>(items: Iterable<T>): Stream<T, void, Error> {
    return Stream.from<T, void, never>((sink) => {
      for (const item of items) {
        sink.next(Right.of(item));
      }
      sink.end(Right.of(undefined));
    });
  }

  /**
   * A stream from a computation that cannot fail by itself. What it throws is turned into a
   * failure by `from`, and by `map` and `flatMap`, whose types include Error. Enforces the grammar:
   * nothing after the end, nothing after a cancel, one end.
   *
   * @param computation How the stream delivers its items and ends, through the sink it is given.
   * @returns A cold stream that runs `computation` for each subscriber, enforcing the grammar.
   */
  private static make<T, R, E>(computation: StreamComputation<T, R, E>): Stream<T, R, E> {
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
      const sink: StreamSink<T, R, E> = {
        next: (item) => {
          if (!finished) {
            observe(() => observer.next?.(item));
          }
        },
        end: (result) => {
          if (!finished) {
            finished = true;
            release();
            observe(() => observer.end?.(result));
          }
        },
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
          // `from`, `[CHAIN]`), and `fromEither` cannot throw.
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
   * Map what the stream ends with. Items and a failure pass through. A throw fails the stream.
   *
   * The function is recorded on the stream, not run through a new subscription, so a chain of maps
   * is one subscription, of any length.
   *
   * @param f The function applied to the stream's successful end.
   * @returns A stream with the same items, that ends with `f`'s result, or with the failure.
   */
  [MAP]<U>(f: (result: R) => U): Stream<T, U, E | Error> {
    const { start, steps } = this.#plan;
    const step: EndStep = (result) => match<unknown, unknown, Either<unknown, unknown>>(result, {
      Right: (value) => attemptAsError(() => f(value as R)),
      Left: (error) => Left.of(error),
    });
    return new Stream<T, U, E | Error>(start as Start<T, U, E | Error>, { step, before: steps });
  }

  /**
   * Applies the function this stream ends with to the stream `fa`: this stream runs first, then
   * `fa`, and the stream ends with the function applied to `fa`'s result. A failure in either ends
   * the stream there, as with `flatMap`.
   *
   * @param fa The stream whose result the function is applied to.
   * @returns A stream of both streams' items, ending with the applied result.
   */
  [AP]<A, B, T2, F>(
    this: Stream<T, (value: A) => B, E>,
    fa: Stream<T2, A, F>,
  ): Stream<T | T2, B, E | F | Error> {
    return this[CHAIN]((f) => fa[MAP](f));
  }

  /**
   * Chain another stream (the monad's bind): run this one, delivering its items; when it ends with
   * a Right `r`, run `f(r)`, delivering its items, and end with its end. If it ends with a Left,
   * `f` never runs. A throw in `f` ends the stream with a failure. Cancelling cancels whichever
   * stream is running.
   *
   * @param f Makes the next stream from the successful end of this one.
   * @returns A stream of this stream's items, then the next stream's, ending with its end.
   */
  [CHAIN]<T2, R2, F>(f: (result: R) => Stream<T2, R2, F>): Stream<T | T2, R2, E | F | Error> {
    return Stream.make<T | T2, R2, E | F | Error>((sink) => {
      // The cancel of the stream running now: the first source's, then the next stream's.
      let cancelRunning: Cancel = () => {};
      let stopped = false;
      // Every subscription in the chain goes through `later`, the source included: a chain of any
      // depth is then started one source after another, not nested in the start of the one above.
      // Items and the end go through it too, so their results unwind without nesting their calls.
      later(() => {
        if (stopped) {
          return;
        }
        cancelRunning = subscribe(this, {
          next: (item) => later(() => sink.next(item)),
          end: (result) => {
            // Pure up to here: the next stream, or the failure that replaces the end.
            const next = flatMap(result, (value) => attemptAsError(() => f(value)));
            use(next, {
              Left: (error) => later(() => sink.end(Left.of(error))),
              Right: (stream) => later(() => {
                if (!stopped) {
                  cancelRunning = subscribe(stream, {
                    next: (item) => later(() => sink.next(item)),
                    end: (end) => later(() => sink.end(end)),
                  });
                }
              }),
            });
          },
        });
      });
      return () => {
        stopped = true;
        cancelRunning();
      };
    });
  }
}

/** Work waiting for the synchronous run in progress to finish. */
const waiting = new Queue<() => void>();
let running = false;

/**
 * Run `work` once the synchronous run in progress has returned, so that chained streams do not
 * nest their calls on the stack: a chain of a thousand `flatMap`s runs at a constant depth. Outside
 * a run, `work` runs at once, and so does everything it schedules, before this returns.
 *
 * @param work The step to run after the current one.
 */
function later(work: () => void): void {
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
 * `f()` as an Either: a Right of its result, or a Left of what it threw, as an Error.
 *
 * @param f The function to call.
 * @returns A Right of `f`'s result, or a Left of what it threw, as an Error.
 */
export function attemptAsError<U>(f: () => U): Either<U, Error> {
  try {
    return Right.of<U, Error>(f());
  } catch (error) {
    return Left.of<Error, U>(toError(error));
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
  const { start, steps } = planOf(stream as Stream<unknown, unknown, unknown>);
  const erased = observer as StreamObserver<unknown, unknown, unknown>;
  // The recorded steps run on the end first, so a map's function runs once per subscriber, even
  // when the observer has no end handler.
  return start({
    next: (item) => {
      erased.next?.(item);
    },
    end: (result) => {
      // Applied before the optional call: an observer with no end handler must not skip the steps.
      const ended = applySteps(steps, result);
      erased.end?.(ended);
    },
  });
}

/**
 * The end after the recorded steps: each step takes the end the one before it gave, oldest first.
 * Collected in a loop, so a long chain of maps needs no recursion.
 *
 * @param steps The steps of the stream, the newest first.
 * @param result The end the source delivered.
 * @returns The end after every step.
 */
function applySteps(
  steps: Steps | undefined,
  result: Either<unknown, unknown>,
): Either<unknown, unknown> {
  const newestFirst: EndStep[] = [];
  for (let node = steps; node !== undefined; node = node.before) {
    newestFirst.push(node.step);
  }
  return newestFirst.reduceRight((end, step) => step(end), result);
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
  const fail = (error: E) => {
    if (!handlers.error) {
      throw error;
    }
    handlers.error(error);
  };
  return subscribe(stream, {
    next: (item) => use(item, { Left: fail, Right: (value) => handlers.next?.(value) }),
    end: (result) => use(result, { Left: fail, Right: (value) => handlers.ok?.(value) }),
  });
}
