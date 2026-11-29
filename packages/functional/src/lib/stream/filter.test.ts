import { expect, test } from "vitest";
import { Emitter } from "./emitter.ts";
import { run } from "./stream.ts";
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
