import { describe, expect, test } from "vitest";
import { Right } from "../monad/either.ts";
import { type Cancel, Stream, type StreamObserver, subscribe } from "./stream.ts";

describe("the source's cleanup runs exactly once", () => {
  test("when the source ends on its own, after it ends", () => {
    const log: string[] = [];
    const stream = Stream.from<number>((sink) => {
      sink.next(Right.of(1));
      log.push("ended");
      sink.end(Right.of(undefined));
      return () => log.push("cleanup");
    });
    subscribe(stream, { next: () => log.push("item") });
    expect(log)
      .toEqual(["item", "ended", "cleanup"]);
  });

  test("when the source ends before its computation returns, it runs as soon as it returns", () => {
    const log: string[] = [];
    const stream = Stream.from<number>((sink) => {
      sink.end(Right.of(undefined));
      log.push("returned");
      return () => log.push("cleanup");
    });
    subscribe(stream, { end: () => log.push("end") });
    expect(log)
      .toEqual(["end", "returned", "cleanup"]);
  });

  test("a later cancel after the end does not run it again", () => {
    let cleanups = 0;
    const stream = Stream.from<number>((sink) => {
      sink.end(Right.of(undefined));
      return () => {
        cleanups++;
      };
    });
    const cancel: Cancel = subscribe(stream, {});
    cancel();
    cancel();
    expect(cleanups)
      .toBe(1);
  });

  test("a cancel runs it once, however often cancel is called", () => {
    let cleanups = 0;
    let stopped = false;
    const stream = Stream.from<number>(() => () => {
      cleanups++;
      stopped = true;
    });
    const cancel = subscribe(stream, {});
    cancel();
    cancel();
    expect(cleanups)
      .toBe(1);
    expect(stopped)
      .toBe(true);
  });

  test("an end after a cancel does not run it a second time", () => {
    let cleanups = 0;
    let finish: (() => void) | undefined;
    const stream = Stream.from<number>((sink) => {
      finish = () => sink.end(Right.of(undefined));
      return () => {
        cleanups++;
      };
    });
    const cancel = subscribe(stream, {});
    cancel();
    finish?.();
    expect(cleanups)
      .toBe(1);
  });

  test("a hot source's remove function runs once, however often cancel is called", () => {
    let removed = 0;
    const stream = Stream.hot<number, void, never>(() => () => {
      removed++;
    });
    const cancel = subscribe(stream, {});
    cancel();
    cancel();
    expect(removed)
      .toBe(1);
  });

  test("a hot source's remove function runs once when the source ends naturally, then not again on cancel", () => {
    let removed = 0;
    let observer!: Required<StreamObserver<number, void, never>>;
    const stream = Stream.hot<number, void, never>((created) => {
      // The hot stream always gives its source an end handler.
      observer = created as Required<StreamObserver<number, void, never>>;
      return () => {
        removed++;
      };
    });
    const cancel = subscribe(stream, {});
    observer.end(Right.of(undefined));
    cancel();
    expect(removed)
      .toBe(1);
  });

  test("a hot source that ends while it is subscribed has its remove function run once it returns", () => {
    let removed = 0;
    const stream = Stream.hot<number, void, never>((observer) => {
      (observer as Required<StreamObserver<number, void, never>>).end(Right.of(undefined));
      return () => {
        removed++;
      };
    });
    subscribe(stream, {});
    expect(removed)
      .toBe(1);
  });
});
