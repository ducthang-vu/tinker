// Whether the relations, ranges and number literals of a `@match`'s cases cover every number,
// for the exhaustiveness check of `template-check.ts`. Each such pattern is an interval of the
// real line (`< 60` is (-∞, 60), `60..89` is [60, 89], `5` is [5, 5]); a sweep from -∞ checks
// that the intervals leave no gap up to +∞. `NaN`, which no relation and no range matches, is
// not counted: TypeScript's `number` does not tell it apart.

import type { CompiledNode } from "@tinker/core/compiler";

type Pattern = Extract<CompiledNode, { kind: "map" }>["item"];

/** An interval of the real line: each end, and whether the interval holds it. */
interface Interval {
  readonly low: number;
  readonly lowIn: boolean;
  readonly high: number;
  readonly highIn: boolean;
}

/** Where a sweep has covered up to: the point, and whether it holds it. */
interface Reach {
  readonly at: number;
  readonly holds: boolean;
}

/**
 * Whether the patterns, taken together, match every number but `NaN`.
 *
 * @param patterns The patterns of the unguarded cases, in any order.
 * @returns `true` when their intervals cover the real line.
 */
export function coversNumbers(patterns: readonly Pattern[]): boolean {
  // flatMap gives a new array, so sorting it changes nothing of the caller's.
  const intervals = patterns.flatMap(intervalsOf)
    .sort((a, b) => a.low - b.low || Number(b.lowIn) - Number(a.lowIn));
  const reach = intervals.reduce<Reach | undefined>(
    (current, next) => current === undefined ? undefined : extend(current, next),
    { at: -Infinity, holds: true },
  );
  return reach?.at === Infinity;
}

/** The reach after `next`, or undefined when a gap lies between them. */
function extend(reach: Reach, next: Interval): Reach | undefined {
  const gap = next.low > reach.at || (next.low === reach.at && !next.lowIn && !reach.holds);
  if (gap) {
    return undefined;
  }
  const further = next.high > reach.at || (next.high === reach.at && next.highIn);
  return further ? { at: next.high, holds: next.highIn } : reach;
}

/** The intervals of numbers a pattern matches, when it matches only intervals of numbers. */
function intervalsOf(pattern: Pattern): Interval[] {
  switch (pattern.kind) {
    case "value":
      return typeof pattern.value === "number" ? [closed(pattern.value, pattern.value)] : [];
    case "range":
      return [closed(pattern.min ?? -Infinity, pattern.max ?? Infinity)];
    case "compare":
      return typeof pattern.value === "number" ? relationOf(pattern.operator, pattern.value) : [];
    case "as":
      return intervalsOf(pattern.pattern);
    case "alt":
      return pattern.options.flatMap(intervalsOf);
    default:
      return [];
  }
}

/** The interval from `low` to `high`, both held. */
function closed(low: number, high: number): Interval {
  return { low, lowIn: true, high, highIn: true };
}

/** The interval of the numbers in the relation to `value`; `!==` is left to the types. */
function relationOf(operator: Extract<Pattern, { kind: "compare" }>["operator"], value: number): Interval[] {
  switch (operator) {
    case "<":
      return [{ low: -Infinity, lowIn: true, high: value, highIn: false }];
    case "<=":
      return [{ low: -Infinity, lowIn: true, high: value, highIn: true }];
    case ">":
      return [{ low: value, lowIn: false, high: Infinity, highIn: true }];
    case ">=":
      return [{ low: value, lowIn: true, high: Infinity, highIn: true }];
    case "!==":
      return [];
  }
}
