// Emitter<T, R, E>: the owner's side of a hot stream. Values happen whether or not anyone listens
// (a click, an output of a directive); subscribers listen from the moment they subscribe.
//
//   const selected = Emitter.create<ItemId>();
//   run(selected.stream, { next: (id) => select(id) });   // what others get
//   selected.emit(id);                                    // what the owner does
//
// The owner holds the emitter and can emit and end it. What it hands out is only `stream`, which
// can be subscribed to, so only the owner decides what is emitted and when it ends.
//
// - Items reach the subscribers in the order they subscribed, each in the order they were emitted.
//   Emitting from inside a listener is queued until the current value has reached everyone, so no
//   listener sees the values out of order.
// - The end is remembered: a subscriber arriving after it is told at once. After the end, `emit`
//   does nothing.
// - Cancelling is silent and takes effect immediately: a listener cancelled by an earlier listener
//   of the same delivery is not called.
// - An exception thrown by a listener is the listener's bug, not the stream's failure. The other
//   listeners still run, and it is reported (see unhandled.ts) rather than thrown into `emit`.

import { Right, Left, type Either } from "../monad/either.ts";
import { None, Some, type Maybe } from "../monad/maybe.ts";
import { match } from "../monad/monad.ts";
import { reportUnhandled } from "./unhandled.ts";
import { type Cancel, Stream, type StreamObserver } from "./stream.ts";

/** One subscriber, and whether it is still listening. */
interface Subscription<T, R, E> {
  readonly observer: StreamObserver<T, R, E>;
  active: boolean;
}

/** What waits in the queue: an item, or the end. */
type Event<T, R, E>
  = | { readonly kind: "item"; readonly item: Either<T, E> }
    | { readonly kind: "end"; readonly result: Either<R, E> };

/** The events waiting to be delivered, whether a delivery is running, and whether the end is in. */
interface Line<T, R, E> {
  readonly waiting: readonly Event<T, R, E>[];
  readonly delivering: boolean;
  /** Set when the end is emitted: anything emitted after it is ignored. */
  readonly ended: boolean;
}

/**
 * Adds an event to the line. Anything after the end is ignored.
 *
 * @param line The line before the event.
 * @param event The item or the end to add.
 * @returns The new line, and whether the event must start a delivery (it is the only one).
 */
function join<T, R, E>(line: Line<T, R, E>, event: Event<T, R, E>): [Line<T, R, E>, boolean] {
  if (line.ended) {
    return [line, false];
  }
  return [{
    waiting: [...line.waiting, event],
    delivering: true,
    ended: line.ended || event.kind === "end",
  }, !line.delivering];
}

/**
 * Takes the next waiting event off the line. When none is left, the line goes idle.
 *
 * @param line The line before taking.
 * @returns The new line, and the event taken, if any.
 */
function takeNext<T, R, E>(line: Line<T, R, E>): [Line<T, R, E>, Event<T, R, E> | undefined] {
  const [next, ...waiting] = line.waiting;
  if (next === undefined) {
    return [{ ...line, delivering: false }, undefined];
  }
  return [{ ...line, waiting }, next];
}

/**
 * A hot source for a stream. Create one with `Emitter.create`, hand out `stream`, and emit into it.
 *
 * @example
 * ```ts
 * import { Emitter, run } from "@tinker/functional";
 *
 * const selected = Emitter.create<number>();
 * run(selected.stream, { next: (id) => console.log(id) });
 * selected.emit(7);
 * ```
 */
export class Emitter<T, R = void, E = never> {
  /** What the owner hands out: subscribe to it, but not emit or end it. */
  readonly stream: Stream<T, R, E>;

  private readonly subscriptions = new Set<Subscription<T, R, E>>();
  /** What waits to be delivered, and whether a delivery is running. */
  private line: Line<T, R, E> = { waiting: [], delivering: false, ended: false };
  /** Set when the end reached the subscribers: later subscribers get it at once. */
  private final: Maybe<Either<R, E>> = None.of();

  private constructor() {
    this.stream = Stream.hot((observer) => this.subscribe(observer));
  }

  /**
   * A new emitter with no subscribers.
   *
   * @returns An emitter that has no subscribers yet.
   */
  static create<T, R = void, E = never>(): Emitter<T, R, E> {
    return new Emitter<T, R, E>();
  }

  /**
   * Emit a successful item.
   *
   * @param value The item to deliver to the subscribers.
   */
  emit(value: T): void {
    this.enqueue({ kind: "item", item: Right.of(value) });
  }

  /**
   * Emit a failure as an item: the stream goes on.
   *
   * @param error The failure to deliver as an item.
   */
  emitError(error: E): void {
    this.enqueue({ kind: "item", item: Left.of(error) });
  }

  /**
   * End the stream successfully, with `result`.
   *
   * @param result The result the subscribers' `end` receives.
   */
  complete(result: R): void {
    this.enqueue({ kind: "end", result: Right.of(result) });
  }

  /**
   * End the stream with a failure: it will not go on.
   *
   * @param error The failure the subscribers' `end` receives.
   */
  fail(error: E): void {
    this.enqueue({ kind: "end", result: Left.of(error) });
  }

  /**
   * Adds a subscriber, or tells it at once when the stream is already over.
   *
   * @param observer The subscriber's handlers.
   * @returns A function that stops the subscriber from receiving anything more.
   */
  private subscribe(observer: StreamObserver<T, R, E>): Cancel {
    const over = match(this.final, {
      Some: (result) => ({ result }),
      None: () => undefined,
    });
    if (over !== undefined) {
      // Already over: tell it, as if it had been there.
      this.call(() => observer.end?.(over.result));
      return () => {};
    }
    const subscription: Subscription<T, R, E> = { observer, active: true };
    this.subscriptions.add(subscription);
    return () => {
      subscription.active = false;
      this.subscriptions.delete(subscription);
    };
  }

  /**
   * Adds an event to the queue, and delivers the queue unless a delivery is already running.
   *
   * @param event The item or the end to emit.
   */
  private enqueue(event: Event<T, R, E>): void {
    const [line, start] = join(this.line, event);
    this.line = line;
    if (start) {
      this.drain();
    }
  }

  /**
   * Delivers the waiting events, in order, until none is left. A delivery that is already running
   * takes the event next, so this runs only when nothing else is.
   */
  private drain(): void {
    try {
      let next = this.take();
      while (next !== undefined) {
        this.deliver(next);
        next = this.take();
      }
    } finally {
      this.line = { ...this.line, delivering: false };
    }
  }

  /**
   * The next waiting event, if any: none means the line is idle.
   *
   * @returns The event to deliver next, or undefined.
   */
  private take(): Event<T, R, E> | undefined {
    const [line, next] = takeNext(this.line);
    this.line = line;
    return next;
  }

  /**
   * Sends one event to every active subscriber, in the order they subscribed.
   *
   * @param event The item or the end to send.
   */
  private deliver(event: Event<T, R, E>): void {
    if (event.kind === "end") {
      this.final = Some.of(event.result);
    }
    // A snapshot: who subscribes during this delivery waits for the next event.
    for (const subscription of [...this.subscriptions]) {
      if (!subscription.active) {
        continue; // cancelled by an earlier listener of this same delivery
      }
      if (event.kind === "end") {
        subscription.active = false;
        this.call(() => subscription.observer.end?.(event.result));
      } else {
        this.call(() => subscription.observer.next?.(event.item));
      }
    }
    if (event.kind === "end") {
      this.subscriptions.clear();
    }
  }

  /**
   * Call a listener: what it throws is reported, and does not reach the others or the owner.
   *
   * @param listener The call to make.
   */
  private call(listener: () => void): void {
    try {
      listener();
    } catch (error) {
      reportUnhandled(error);
    }
  }
}
