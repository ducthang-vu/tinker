// switchMap: runs a task for each value of a stream, and keeps only the newest. When a value
// arrives while a task is still running, that task is cancelled and reported as Superseded, and
// the new value starts its own task. The result has one item per value, in the order the values
// settled. It ends once the source has ended and no task is running. A failed item of the source
// is passed on as a failed item, and the stream goes on, as in `filter` and `scan`. A failure of
// the source's end fails the result and cancels the running task; so does a throw of `f`, which
// also cancels the source. Unsubscribing cancels it too, and no task is started after that.
//
// The state is data, changed only by `reduce`, which gives the effects to make. `apply` makes them.
// So the rules are in one pure function over events, and the calls (sink, tasks, cancels) are in
// one place.

import { attempt, type Either, Left, Right } from "../either.ts";
import { match, use } from "../../core/match.ts";
import { type Cancel, isClosed, run, Stream, subscribe } from "./stream.ts";
import type { Task } from "./task.ts";

/** Why a value has no outcome of its own: a newer value replaced it before it settled. */
export class Superseded {
  private constructor() {}

  /**
   * The marker for a superseded value.
   *
   * @returns A Superseded.
   */
  static of(): Superseded {
    return new Superseded();
  }
}

/** One item of a switched stream: a source value, and what became of its task. */
export interface Switched<T, U, F> {
  /** The source value this item is about. */
  readonly value: T;
  /** The task's success or failure, or Superseded when a newer value replaced it. */
  readonly outcome: Either<U, F | Superseded>;
}

/** The task running for the current value. `cancel` is known once `run` has returned. */
interface Running<T> {
  readonly id: object;
  readonly value: T;
  readonly cancel: Cancel | undefined;
}

/** Everything the rules need to know between events. */
interface State<T> {
  readonly running: Running<T> | undefined;
  readonly sourceEnded: boolean;
  readonly failed: boolean;
  readonly closed: boolean;
}

/** What happens: a source event, a task settling, a task starting, or a throw of `f`. */
type Event<T, U, F, E>
  = | { readonly kind: "value"; readonly value: T }
    | { readonly kind: "sourceItemFailed"; readonly error: E }
    | { readonly kind: "sourceFailed"; readonly error: E }
    | { readonly kind: "sourceEnded" }
    | { readonly kind: "settled"; readonly value: T; readonly outcome: Either<U, F> }
    | { readonly kind: "started"; readonly id: object; readonly cancel: Cancel }
    | { readonly kind: "thrown"; readonly error: Error }
    | { readonly kind: "unsubscribed" };

/** What to do, in order. Only `run` calls `f`, and it is always the last effect of its event. */
type Effect<T, U, F, E>
  = | { readonly kind: "item"; readonly item: Switched<T, U, F> }
    | { readonly kind: "failedItem"; readonly error: E | Error }
    | { readonly kind: "end"; readonly result: Either<void, E | Error> }
    | { readonly kind: "cancel"; readonly cancel: Cancel }
    | { readonly kind: "cancelSource" }
    | { readonly kind: "run"; readonly id: object; readonly value: T };

type Step<T, U, F, E> = [State<T>, Effect<T, U, F, E>[]];

/**
 * The effects of a value's arrival: the replaced task is cancelled and reported, then the value's
 * task is started.
 * @param state
 * @param value
 * @returns The next state, and the effects to make.
 */
function startValue<T, U, F, E>(state: State<T>, value: T): Step<T, U, F, E> {
  const id = {};
  const replaced = state.running;
  const effects: Effect<T, U, F, E>[] = [];
  if (replaced !== undefined) {
    if (replaced.cancel !== undefined) {
      effects.push({ kind: "cancel", cancel: replaced.cancel });
    }
    effects.push({
      kind: "item",
      item: { value: replaced.value, outcome: Left.of<F | Superseded, U>(Superseded.of()) },
    });
  }
  effects.push({ kind: "run", id, value });
  return [{ ...state, running: { id, value, cancel: undefined } }, effects];
}

/**
 * The effect of cancelling the running task, if its cancel is known.
 *
 * @param running The running task, if any.
 * @returns The cancel effect, or none.
 */
function cancelRunning<T, U, F, E>(running: Running<T> | undefined): Effect<T, U, F, E>[] {
  return running?.cancel === undefined
    ? []
    : [{ kind: "cancel", cancel: running.cancel }];
}

/**
 * Ends the result, once the source has ended and no task is running.
 * @param state
 * @returns The end, or no effect.
 */
function endIfDone<T, U, F, E>(state: State<T>): Effect<T, U, F, E>[] {
  return state.sourceEnded && state.running === undefined
    ? [{ kind: "end", result: Right.of<void, E | Error>(undefined) }]
    : [];
}

/**
 * Ends the result with a failure, and cancels the task still running, and the source.
 * @param state
 * @param error
 * @returns The next state, and the effects to make.
 */
function fail<T, U, F, E>(state: State<T>, error: E | Error): Step<T, U, F, E> {
  return [
    { ...state, running: undefined, failed: true },
    [
      ...cancelRunning<T, U, F, E>(state.running),
      { kind: "end", result: Left.of<E | Error, void>(error) },
      { kind: "cancelSource" },
    ],
  ];
}

/**
 * The rules: the next state, and the effects of an event.
 * @param state
 * @param event
 * @returns The next state, and the effects to make.
 */
function reduce<T, U, F, E>(state: State<T>, event: Event<T, U, F, E>): Step<T, U, F, E> {
  switch (event.kind) {
    case "value":
      return startValue(state, event.value);
    case "sourceItemFailed":
      return [state, [{ kind: "failedItem", error: event.error }]];
    case "sourceFailed":
      return fail(state, event.error);
    case "sourceEnded": {
      const next = { ...state, sourceEnded: true };
      return [next, endIfDone(next)];
    }
    case "settled": {
      // A task that was cancelled never settles (see `run`), so this is the running one.
      const next = { ...state, running: undefined };
      return [next, [
        { kind: "item", item: { value: event.value, outcome: event.outcome } },
        ...endIfDone<T, U, F, E>(next),
      ]];
    }
    case "started": {
      // A task that settled, or was replaced, before it started is cancelled at once.
      if (state.running?.id !== event.id) {
        return [state, [{ kind: "cancel", cancel: event.cancel }]];
      }
      return [{ ...state, running: { ...state.running, cancel: event.cancel } }, []];
    }
    case "thrown":
      return fail(state, event.error);
    case "unsubscribed":
      return [{ ...state, running: undefined, closed: true }, [
        ...cancelRunning<T, U, F, E>(state.running),
        { kind: "cancelSource" },
      ]];
  }
}

/**
 * Runs `f(value)` for each value of `source`, keeping only the newest running task.
 *
 * @param source The stream of values.
 * @param f Makes the task for a value.
 * @returns A stream of one item per value: its outcome, or Superseded.
 * @example
 * ```ts
 * import { run, Stream, succeed, switchMap } from "@tinker/functional";
 *
 * const queries = Stream.fromIterable(["a", "ab"]);
 * const results = switchMap(queries, (query) => succeed(`results for ${query}`));
 * run(results, { next: (item) => console.log(item) });
 * // Each task settles before the next value arrives, so nothing is superseded here.
 * // With a task that waits, a newer value cancels the older task and reports it as Superseded.
 * ```
 */
export function switchMap<T, R, E, U, F>(
  source: Stream<T, R, E>,
  f: (value: T) => Task<U, F>,
): Stream<Switched<T, U, F>, void, E | Error> {
  return Stream.from<Switched<T, U, F>, void, E | Error>((sink) => {
    let state: State<T> = { running: undefined, sourceEnded: false, failed: false, closed: false };
    let cancelSource: Cancel = () => {};

    const dispatch = (event: Event<T, U, F, E>): void => {
      const [next, effects] = reduce(state, event);
      state = next;
      for (const effect of effects) {
        perform(effect);
      }
    };

    const perform = (effect: Effect<T, U, F, E>): void => {
      switch (effect.kind) {
        case "item":
          sink.next(Right.of<Switched<T, U, F>, E | Error>(effect.item));
          return;
        case "failedItem":
          sink.next(Left.of<E | Error, Switched<T, U, F>>(effect.error));
          return;
        case "end":
          sink.end(effect.result);
          return;
        case "cancel":
          effect.cancel();
          return;
        case "cancelSource":
          cancelSource();
          return;
        case "run": {
          // Unsubscribed while earlier effects of this event were being made: start nothing.
          if (state.closed) {
            return;
          }
          const id = effect.id;
          use(attempt(f)(effect.value), {
            Left: (error) => {
              dispatch({ kind: "thrown", error });
            },
            Right: (task) => {
              const cancel = run(task, {
                next: (result) => {
                  dispatch({ kind: "settled", value: effect.value, outcome: Right.of<U, F>(result) });
                },
                error: (failure) => {
                  dispatch({ kind: "settled", value: effect.value, outcome: Left.of<F, U>(failure) });
                },
              });
              dispatch({ kind: "started", id, cancel });
            },
          });
          return;
        }
      }
    };

    cancelSource = subscribe(source, {
      next: (item, cancelUpstream) => {
        dispatch(match<T, E, Event<T, U, F, E>>(item, {
          Right: (value) => ({ kind: "value", value }),
          Left: (error) => ({ kind: "sourceItemFailed", error }),
        }));
        // A cancel made downstream stops a synchronous source too. The tasks are cancelled when
        // the run's cleanup runs, once the source has returned.
        if (isClosed(sink)) {
          cancelUpstream();
        }
      },
      end: (result) => {
        dispatch(match<R, E, Event<T, U, F, E>>(result, {
          Right: () => ({ kind: "sourceEnded" }),
          Left: (error) => ({ kind: "sourceFailed", error }),
        }));
      },
    });
    if (state.failed) {
      cancelSource();
    }
    return () => {
      dispatch({ kind: "unsubscribed" });
    };
  });
}
