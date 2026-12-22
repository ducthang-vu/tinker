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

import { Right, Left, type Either } from "../either.ts";
import { None, Some, type Maybe } from "../maybe.ts";
import { match } from "../../core/match.ts";
import { reportUnhandled } from "./unhandled.ts";
import { type Cancel, Stream, type StreamObserver } from "./stream.ts";
import { Queue } from "./queue.ts";

/** One subscriber, and whether it is still listening. */
interface Subscription<T, R, E> {
  readonly observer: StreamObserver<T, R, E>;
  active: boolean;
  /** Stops this subscriber: it receives nothing more. Also given to its `next` handler. */
  readonly stop: Cancel;
}

/** What waits in the queue: an item, or the end. */
type Event<T, R, E>
  = | { readonly kind: "item"; readonly item: Either<T, E> }
    | { readonly kind: "end"; readonly result: Either<R, E> };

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
  readonly stream: Stream<T, R, E | Error>;

  private readonly subscriptions = new Set<Subscription<T, R, E>>();
  /** What waits to be delivered, in order. */
  private readonly waiting = new Queue<Event<T, R, E>>();
  /** Whether a delivery is running: an event emitted now only waits its turn. */
  private delivering = false;
  /** Set when the end is emitted: anything emitted after it is ignored. */
  private ended = false;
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
    const subscription: Subscription<T, R, E> = {
      observer,
      active: true,
      stop: () => {
        subscription.active = false;
        this.subscriptions.delete(subscription);
      },
    };
    this.subscriptions.add(subscription);
    return subscription.stop;
  }

  /**
   * Adds an event to the queue, and delivers the queue unless a delivery is already running.
   *
   * @param event The item or the end to emit.
   */
  private enqueue(event: Event<T, R, E>): void {
    if (!this.ended) {
      this.ended = event.kind === "end";
      this.waiting.push(event);
      if (!this.delivering) {
        this.drain();
      }
    }
  }

  /**
   * Delivers the waiting events, in order, until none is left. An event emitted by a listener
   * during this runs after the ones already waiting, in this same loop, so it lands before the
   * outer emit returns.
   */
  private drain(): void {
    this.delivering = true;
    try {
      for (const event of this.waiting.drain()) {
        this.deliver(event);
      }
    } finally {
      this.delivering = false;
    }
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
    // A snapshot: who subscribes during this delivery waits for the next event. A subscriber that
    // an earlier listener cancelled during this delivery is skipped.
    for (const subscription of [...this.subscriptions]) {
      if (subscription.active) {
        this.notify(subscription, event);
      }
    }
    if (event.kind === "end") {
      this.subscriptions.clear();
    }
  }

  /**
   * Sends one event to one active subscriber.
   *
   * @param subscription The subscriber to send to.
   * @param event The item or the end to send.
   */
  private notify(subscription: Subscription<T, R, E>, event: Event<T, R, E>): void {
    if (event.kind === "end") {
      subscription.active = false;
      this.call(() => subscription.observer.end?.(event.result));
    } else {
      this.call(() => subscription.observer.next?.(event.item, subscription.stop));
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
