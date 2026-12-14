// The queues of the stream and the emitter, at 1k, 10k and 100k waiting events.
//
//   npm run bench:functional              (or: node packages/functional/bench/queue.bench.ts)
//   node packages/functional/bench/queue.bench.ts --runs 9
//
// Each case queues every event at once. In the emitter, the first listener emits the rest, so they
// wait their turn in the emitter's queue. In the stream, the end of a stream starts a run of
// synchronous items, so they wait in the stream's queue. The listener only counts, so the time is
// the queueing. Each size runs `--runs` times (default 5) and the table gives the median and the
// minimum, in milliseconds. Run it on an otherwise idle machine.
//
// Node runs the TypeScript directly (type stripping, Node 22.18 and later), so this file has no
// build step and no test runner.

import { parseArgs } from "node:util";
import { flatMap } from "../src/lib/algebra/functor.ts";
import { Emitter } from "../src/lib/types/stream/emitter.ts";
import { Stream, run } from "../src/lib/types/stream/stream.ts";

const SIZES = [1_000, 10_000, 100_000];

/**
 * Emits `size` events from inside the first event's listener, so all but the first are queued.
 *
 * @param size How many events to deliver.
 * @returns How many events the listener counted.
 */
function burstFromListener(size: number): number {
  const emitter = Emitter.create<number>();
  let counted = 0;
  run(emitter.stream, {
    next: (value) => {
      counted += 1;
      if (value === 0) {
        for (let i = 1; i < size; i += 1) {
          emitter.emit(i);
        }
      }
    },
  });
  emitter.emit(0);
  return counted;
}

/**
 * Ends a stream, then runs a synchronous stream of `size` items from the end's step, so the items
 * wait in the stream's queue.
 *
 * @param size How many items the second stream delivers.
 * @returns How many items the listener counted.
 */
function burstFromChain(size: number): number {
  const items = Array.from({ length: size }, (_, index) => index);
  let counted = 0;
  run(flatMap(Stream.end(0), () => Stream.fromIterable(items)), {
    next: () => {
      counted += 1;
    },
  });
  return counted;
}

/**
 * Times one case, in milliseconds, and checks that every queued event was counted.
 *
 * @param name The case's name, for the error if the count is wrong.
 * @param size The number of queued events.
 * @param work The case to time: it returns how many events it counted.
 * @returns The time the case took.
 */
function timeOnce(name: string, size: number, work: (size: number) => number): number {
  const start = performance.now();
  const counted = work(size);
  const elapsed = performance.now() - start;
  if (counted !== size) {
    throw new Error(`${name} counted ${counted} of ${size} events`);
  }
  return elapsed;
}

/**
 * The median and the minimum of the times, in milliseconds.
 *
 * @param times The times to summarise. Not empty.
 * @returns The median and the minimum.
 */
function summarise(times: readonly number[]): { median: number; min: number } {
  const sorted = [...times].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1
    ? sorted[middle] as number
    : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
  return { median, min: sorted[0] as number };
}

const { values } = parseArgs({ options: { runs: { type: "string", default: "5" } } });
const runs = Number(values.runs);

const CASES: [string, (size: number) => number][] = [
  ["emitter: events emitted from a listener", burstFromListener],
  ["stream: items of a chained stream", burstFromChain],
];

console.log(`| case | events | median ms | min ms |`);
console.log(`| --- | ---: | ---: | ---: |`);
for (const size of SIZES) {
  for (const [name, work] of CASES) {
    timeOnce(name, size, work); // warm up: the first run pays for the JIT
    const times = Array.from({ length: runs }, () => timeOnce(name, size, work));
    const { median, min } = summarise(times);
    console.log(`| ${name} | ${size.toLocaleString("en-US")} | ${median.toFixed(2)} | ${min.toFixed(2)} |`);
  }
}
