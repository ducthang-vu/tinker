import { describe, expect, test } from "vitest";
import { Right } from "../monad/either.ts";
import { type Cancel, Stream, subscribe } from "./stream.ts";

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
});
