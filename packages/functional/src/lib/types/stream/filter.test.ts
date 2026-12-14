import { expect, test } from "vitest";
import { Emitter } from "./emitter.ts";
import { run, Stream } from "./stream.ts";
import { filter } from "./filter.ts";

test("keeps only the values the predicate accepts, in order", () => {
  const numbers = Emitter.create<number>();
  const evens: number[] = [];
  run(filter(numbers.stream, (value) => value % 2 === 0), {
    next: (value) => {
      evens.push(value);
    },
  });
  numbers.emit(1);
  numbers.emit(2);
  numbers.emit(3);
  numbers.emit(4);
  expect(evens)
    .toEqual([2, 4]);
});

test("ends when the source ends", () => {
  const numbers = Emitter.create<number>();
  let ended = false;
  run(filter(numbers.stream, () => true), {
    ok: () => {
      ended = true;
    },
  });
  numbers.complete(undefined);
  expect(ended)
    .toBe(true);
});

test("an error of the source passes through the filter", () => {
  const numbers = Emitter.create<number, void, string>();
  const seen: string[] = [];
  run(filter(numbers.stream, (value) => value > 0), {
    next: (value) => {
      seen.push(`value ${value}`);
    },
    error: (error) => {
      seen.push(`error ${error}`);
    },
  });
  numbers.emitError("boom");
  numbers.emit(1);
  expect(seen)
    .toEqual(["error boom", "value 1"]);
});

test("a throwing predicate ends the stream with its Error, and the source is not read further (hot)", () => {
  const numbers = Emitter.create<number>();
  const seen: number[] = [];
  const events: string[] = [];
  run(
    filter(numbers.stream, (value) => {
      seen.push(value);
      if (value === 2) {
        throw new Error("boom");
      }
      return true;
    }),
    {
      next: (value) => events.push(`item ${value}`),
      error: (error) => events.push(error.message),
    },
  );
  numbers.emit(1);
  numbers.emit(2);
  numbers.emit(3);
  expect(events)
    .toEqual(["item 1", "boom"]);
  expect(seen)
    .toEqual([1, 2]);
});

test("a throwing predicate ends a cold stream with its Error, and stops calling the predicate", () => {
  const seen: number[] = [];
  const events: string[] = [];
  run(
    filter(Stream.fromIterable([1, 2, 3]), (value) => {
      seen.push(value);
      if (value === 2) {
        throw new Error("boom");
      }
      return true;
    }),
    {
      next: (value) => events.push(`item ${value}`),
      error: (error) => events.push(error.message),
    },
  );
  expect(events)
    .toEqual(["item 1", "boom"]);
  expect(seen)
    .toEqual([1, 2]);
});
