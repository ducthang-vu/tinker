// Sets of numbers for the exhaustiveness check of `template-check.ts`: what of `number` a match's
// relations (`< 60`), ranges (`60..89`) and number literals leave, as a type. A set is a union of
// intervals, each written as a string (`"(89, 90)"`, `"[10, inf)"`), carried by a branded number,
// `$Numbers<S>`. Each such pattern takes its interval out of the sets of a type's cases with
// `$NumberRest`: `number` is the whole line, and a number literal is kept or dropped by comparing
// it with the interval's ends. The ends are compared as decimal strings (`$Cmp`), so a literal
// that TypeScript writes with an exponent (`1e21`) is read as all of `number`, which keeps the
// check sound. `NaN`, which no relation and no range matches, is not in any set: TypeScript's
// `number` does not tell it apart.

import type { CompiledNode } from "@tinker/core/compiler";

type Pattern = Extract<CompiledNode, { kind: "map" }>["item"];

/**
 * The interval of the numbers a pattern matches, when it is a relation, a range or a number
 * literal with ends written without an exponent; undefined otherwise.
 *
 * @param pattern The pattern.
 * @returns The interval, as `$NumberRest` reads it: `"[0, 59]"`, `"(-inf, 60)"`.
 */
export function intervalOf(pattern: Pattern): string | undefined {
  switch (pattern.kind) {
    case "value":
      return typeof pattern.value === "number" ? between("[", pattern.value, pattern.value, "]") : undefined;
    case "range":
      return between(
        pattern.min === undefined ? "(" : "[",
        pattern.min ?? "-inf",
        pattern.max ?? "inf",
        pattern.max === undefined ? ")" : "]",
      );
    case "compare":
      return typeof pattern.value === "number" ? relationOf(pattern.operator, pattern.value) : undefined;
    default:
      return undefined;
  }
}

/** The interval of a relation to a number; `!==` is no interval. */
function relationOf(
  operator: Extract<Pattern, { kind: "compare" }>["operator"],
  value: number,
): string | undefined {
  switch (operator) {
    case "<":
      return between("(", "-inf", value, ")");
    case "<=":
      return between("(", "-inf", value, "]");
    case ">":
      return between("(", value, "inf", ")");
    case ">=":
      return between("[", value, "inf", ")");
    case "!==":
      return undefined;
  }
}

/** The interval written from its ends, or undefined when an end has an exponent. */
function between(
  open: string,
  low: number | string,
  high: number | string,
  close: string,
): string | undefined {
  const ends = [low, high].map(String);
  return ends.every((end) => /^(-?\d+(\.\d+)?|-?inf)$/.test(end))
    ? `${open}${ends[0]!}, ${ends[1]!}${close}`
    : undefined;
}

/**
 * What a check file declares for sets of numbers: the brand, the comparison of two decimal
 * strings (`"lt"`, `"eq"` or `"gt"`; `-inf` and `inf` are the ends of the line), an interval
 * cut below or above a point, an interval less another, and `$NumberRest`, which takes an
 * interval out of each case of a type.
 */
export const NUMBER_HELPERS: readonly string[] = [
  "declare const $numbers: unique symbol;",
  "type $Numbers<S extends string> = number & { readonly [$numbers]: S };",
  "type $DigitCmp<A, B> = A extends B ? \"eq\""
  + " : \"0123456789\" extends `${string}${A & string}${string}${B & string}${string}` ? \"lt\" : \"gt\";",
  "type $LengthCmp<A extends string, B extends string> = A extends `${string}${infer RA}`"
  + " ? (B extends `${string}${infer RB}` ? $LengthCmp<RA, RB> : \"gt\") : (B extends \"\" ? \"eq\" : \"lt\");",
  "type $Head<S extends string> = S extends `${infer H}${string}` ? H : \"0\";",
  "type $Tail<S extends string> = S extends `${string}${infer R}` ? R : \"\";",
  "type $DigitsCmp<A extends string, B extends string> = [A, B] extends [\"\", \"\"] ? \"eq\""
  + " : $DigitCmp<$Head<A>, $Head<B>> extends \"eq\" ? $DigitsCmp<$Tail<A>, $Tail<B>> : $DigitCmp<$Head<A>, $Head<B>>;",
  "type $Whole<S extends string> = S extends `${infer W}.${string}` ? W : S;",
  "type $Fraction<S extends string> = S extends `${string}.${infer F}` ? F : \"\";",
  "type $AbsCmp<A extends string, B extends string> = $LengthCmp<$Whole<A>, $Whole<B>> extends \"eq\""
  + " ? ($DigitsCmp<$Whole<A>, $Whole<B>> extends \"eq\" ? $DigitsCmp<$Fraction<A>, $Fraction<B>> : $DigitsCmp<$Whole<A>, $Whole<B>>)"
  + " : $LengthCmp<$Whole<A>, $Whole<B>>;",
  "type $Flip<C> = C extends \"lt\" ? \"gt\" : C extends \"gt\" ? \"lt\" : C;",
  "type $Cmp<A extends string, B extends string> = A extends B ? \"eq\" : A extends \"-inf\" ? \"lt\" : B extends \"-inf\" ? \"gt\""
  + " : A extends \"inf\" ? \"gt\" : B extends \"inf\" ? \"lt\""
  + " : A extends `-${infer PA}` ? (B extends `-${infer PB}` ? $Flip<$AbsCmp<PA, PB>> : \"lt\")"
  + " : B extends `-${string}` ? \"gt\" : $AbsCmp<A, B>;",
  "type $Interval<O, Lo extends string, Hi extends string, C> = $Cmp<Lo, Hi> extends \"lt\" ? `${O & string}${Lo}, ${Hi}${C & string}`"
  + " : $Cmp<Lo, Hi> extends \"eq\" ? ([O, C] extends [\"[\", \"]\"] ? `[${Lo}, ${Hi}]` : never) : never;",
  "type $Below<I, U extends string, UC> = I extends `${infer O}${infer Lo}, ${infer Hi}${\"]\" | \")\"}`"
  + " ? ($Cmp<Hi, U> extends \"lt\" ? I : $Cmp<Hi, U> extends \"eq\" ? $Interval<O, Lo, U, I extends `${string}]` ? UC : \")\">"
  + " : $Interval<O, Lo, U, UC>) : never;",
  "type $Above<I, L extends string, LO> = I extends `${infer O}${infer Lo}, ${infer Hi}${\"]\" | \")\"}`"
  + " ? ($Cmp<Lo, L> extends \"gt\" ? I : $Interval<$Cmp<Lo, L> extends \"eq\" ? (O extends \"[\" ? LO : \"(\") : LO, L, Hi,"
  + " I extends `${string}]` ? \"]\" : \")\">) : never;",
  "type $Minus<I, R> = R extends `${infer RO}${infer RLo}, ${infer RHi}${\"]\" | \")\"}`"
  + " ? (RLo extends \"-inf\" ? never : $Below<I, RLo, RO extends \"[\" ? \")\" : \"]\">)"
  + " | (RHi extends \"inf\" ? never : $Above<I, RHi, R extends `${string}]` ? \"(\" : \"[\">) : never;",
  "type $Inside<M extends string, R> = R extends `${infer RO}${infer RLo}, ${infer RHi}${\"]\" | \")\"}`"
  + " ? ($Cmp<RLo, M> extends \"lt\" ? true : $Cmp<RLo, M> extends \"eq\" ? RO extends \"[\" ? true : false : false) extends true"
  + " ? ($Cmp<M, RHi> extends \"lt\" ? true : $Cmp<M, RHi> extends \"eq\" ? R extends `${string}]` ? true : false : false)"
  + " : false : false;",
  "type $NumberSet<S> = [S] extends [never] ? never : $Numbers<S & string>;",
  "type $Decimal<T extends number> = `${T}` extends `${\"-\" | \"\"}${bigint}` | `${\"-\" | \"\"}${bigint}.${bigint}` ? true : false;",
  "type $NumberRest<T, R> = T extends $Numbers<infer S> ? $NumberSet<$Minus<S, R>>"
  + " : T extends number ? (number extends T ? $NumberSet<$Minus<\"(-inf, inf)\", R>>"
  + " : $Decimal<T> extends true ? ($Inside<`${T}`, R> extends true ? never : T) : $NumberSet<$Minus<\"(-inf, inf)\", R>>) : T;",
];
