import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Right } from "../monad/either.ts";
import { flatMap, map } from "../functor/functor.ts";
import { filter } from "./filter.ts";
import { Emitter } from "./emitter.ts";
import { scan } from "./scan.ts";
import { type Cancel, Stream, subscribe } from "./stream.ts";
import { delay, fromPromise, succeed } from "./task.ts";
import { switchMap } from "./switch-map.ts";

/**
 * Subscribe and log each item and the end, as "before" when it arrives during `subscribe`, or
 * "after" when it arrives later. Returns the log, which fills as the stream delivers.
 */
function delivery(stream: Stream<unknown, unknown, unknown>): string[] {
  const log: string[] = [];
  let returned = false;
  const mark = (what: string) => log.push(`${what} ${returned ? "after" : "before"} subscribe`);
  subscribe(stream, {
    next: () => mark("item"),
    end: () => mark("end"),
  });
  returned = true;
  return log;
}

// Timers are fake: an asynchronous step fires when the test runs the timers, not when the clock
// happens to pass, so the checks do not depend on machine load.
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("synchronous sources deliver before subscribe returns", () => {
  test("fromIterable", () => {
    expect(delivery(Stream.fromIterable([1, 2])))
      .toEqual([
        "item before subscribe",
        "item before subscribe",
        "end before subscribe",
      ]);
  });

  test("end, fail and fromEither", () => {
    expect(delivery(Stream.end(1)))
      .toEqual(["end before subscribe"]);
    expect(delivery(Stream.fail("bad")))
      .toEqual(["end before subscribe"]);
    expect(delivery(Stream.fromEither(Right.of(1))))
      .toEqual(["end before subscribe"]);
  });

  test("succeed, a task that completes at once: its one item, then the end", () => {
    expect(delivery(succeed(1)))
      .toEqual(["item before subscribe", "end before subscribe"]);
  });

  test("Stream.from with a computation that sends at once", () => {
    const stream = Stream.from<number>((sink) => {
      sink.next(Right.of(1));
      sink.end(Right.of(undefined));
    });
    expect(delivery(stream))
      .toEqual(["item before subscribe", "end before subscribe"]);
  });

  test("map, filter, scan, flatMap and switchMap keep the timing of the source", () => {
    const source = () => Stream.fromIterable([1, 2]);
    expect(delivery(map(source(), () => 1)))
      .toEqual(["item before subscribe", "item before subscribe", "end before subscribe"]);
    expect(delivery(filter(source(), (n) => n > 1)))
      .toEqual(["item before subscribe", "end before subscribe"]);
    expect(delivery(scan(source(), (total: number, n: number) => total + n, 0)))
      .toEqual(["item before subscribe", "item before subscribe", "end before subscribe"]);
    expect(delivery(flatMap(source(), () => Stream.fromIterable([0]))))
      .toEqual([
        "item before subscribe",
        "item before subscribe",
        "end before subscribe",
      ]);
    expect(delivery(switchMap(source(), (n) => succeed(n))))
      .toEqual(["item before subscribe", "item before subscribe", "end before subscribe"]);
  });
});

describe("asynchronous sources deliver after subscribe returns", () => {
  test("delay and fromPromise", async () => {
    const timer = delivery(delay(0));
    const promise = delivery(fromPromise(async () => 1));
    expect(timer)
      .toEqual([]);
    expect(promise)
      .toEqual([]);
    await vi.runAllTimersAsync();
    expect(timer)
      .toEqual(["item after subscribe", "end after subscribe"]);
    expect(promise)
      .toEqual(["item after subscribe", "end after subscribe"]);
  });

  test("Stream.from with a timer", async () => {
    const stream = Stream.from<number>((sink) => {
      const timer = setTimeout(() => sink.end(Right.of(undefined)), 0);
      return () => clearTimeout(timer);
    });
    const log = delivery(stream);
    expect(log)
      .toEqual([]);
    await vi.runAllTimersAsync();
    expect(log)
      .toEqual(["end after subscribe"]);
  });

  test("a flatMap into a timer waits for the timer before its item, and ends after it", async () => {
    const log = delivery(flatMap(Stream.fromIterable([1]), () => delay(0)));
    expect(log)
      .toEqual([]);
    await vi.runAllTimersAsync();
    expect(log)
      .toEqual(["item after subscribe", "end after subscribe"]);
  });

  test("a timer followed by a synchronous step delivers nothing until the timer fires", async () => {
    const log = delivery(flatMap(delay(0), () => Stream.fromIterable([2])));
    expect(log)
      .toEqual([]);
    await vi.runAllTimersAsync();
    expect(log)
      .toEqual(["item after subscribe", "end after subscribe"]);
  });
});

describe("hot sources deliver during the emit call", () => {
  test("an emit reaches each subscriber before emit returns", () => {
    const emitter = Emitter.create<number>();
    const seen: unknown[] = [];
    subscribe(emitter.stream, { next: (item) => seen.push(item) });
    emitter.emit(1);
    expect(seen)
      .toEqual([Right.of(1)]);
  });

  test("an emit with no subscriber is dropped", () => {
    const emitter = Emitter.create<number>();
    emitter.emit(1);
    const seen: unknown[] = [];
    subscribe(emitter.stream, { next: (item) => seen.push(item) });
    expect(seen)
      .toEqual([]);
  });

  test("an emit made inside a handler is queued, and still lands before the outer emit returns", () => {
    const emitter = Emitter.create<number>();
    const seen: unknown[] = [];
    let cancel: Cancel = () => {};
    cancel = subscribe(emitter.stream, {
      next: (item) => {
        seen.push(item);
        if (seen.length === 1) {
          emitter.emit(2);
        }
      },
    });
    emitter.emit(1);
    expect(seen)
      .toEqual([Right.of(1), Right.of(2)]);
    cancel();
  });
});
