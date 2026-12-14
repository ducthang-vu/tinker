// The parsing of a URL into an AppPath, from the root of a route tree. The router uses it for a
// back or forward move, and the builder uses the same pieces for its own steps. It has no
// dependency on the builder, so the router can import it without a cycle.

import {
  flatMap,
  Left,
  map,
  Right,
  sequence,
  valueOrThrow,
  type Either,
} from "@tinker/functional";
import { levelsOf } from "../router/match.ts";
import type { Route } from "../router/route.ts";
import { type AppPath, makeAppPath, type Segment } from "./app-path.ts";

/** A URL that could not be parsed into an AppPath of the route tree. */
export class ParseError extends Error {
  /**
   * A parse error: its reason, the raw input, and the part that failed.
   *
   * @param reason Why the URL is not one of the tree's.
   * @param input The raw URL.
   * @param at The part that failed.
   */
  constructor(
    readonly reason: "NO_ROUTE" | "MALFORMED" | "AMBIGUOUS",
    /** The raw input. */
    readonly input: string,
    /** The part that failed: the segment, the query pair, or the fragment. */
    readonly at: string,
  ) {
    super(`cannot parse "${input}": ${reason} at "${at}"`);
    this.name = "ParseError";
  }
}

/**
 * The segments a route writes for the values it consumed: a param route writes a param, any other
 * writes literals, and a route that takes none writes none.
 *
 * @param route The route.
 * @param values The values it consumed.
 * @returns The segments, in order.
 */
export function segmentsFor(route: Route, values: readonly string[]): readonly Segment[] {
  const name = segmentOf(route.path);
  return values.map((value): Segment => name.startsWith(":")
    ? { kind: "param", name: name.slice(1), value }
    : { kind: "segment", value });
}

/**
 * A path without its leading and trailing slashes.
 *
 * @param path The path of a route.
 * @returns The path without its slashes.
 */
export function segmentOf(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

/**
 * The non-empty parts of a text split on `/`.
 *
 * @param text The text to split.
 * @returns The parts, in order.
 */
export function splitSlashes(text: string): string[] {
  return text.split("/")
    .filter((part) => part !== "");
}

/**
 * The query pairs of a raw query string, decoded. Empty pairs are skipped.
 *
 * @param input The raw URL, for errors.
 * @param queryRaw The query part of the URL, or undefined when there is none.
 * @returns A Right of the decoded pairs, by name; or a Left of the malformed ParseError.
 */
export function parseQueryEither(
  input: string,
  queryRaw: string | undefined,
): Either<Record<string, string>, ParseError> {
  const pairs = (queryRaw === undefined ? [] : queryRaw.split("&"))
    .filter((pair) => pair !== "")
    .map((pair) => {
      const [nameRaw, valueRaw = ""] = splitOnce(pair, "=");
      return flatMap(decodePart(input, nameRaw), (name) =>
        map(decodePart(input, valueRaw), (value): [string, string] => [name, value]));
    });
  return map(sequence(pairs), (entries) => Object.fromEntries(entries));
}

/**
 * The query pairs of a raw query string, decoded, or the ParseError that throws for a malformed
 * part. The builder's public methods throw, so this is the edge where a Left becomes a throw.
 *
 * @param input The raw URL, for errors.
 * @param queryRaw The query part of the URL, or undefined when there is none.
 * @returns The decoded pairs, by name.
 * @throws ParseError when a name or value is not valid percent-encoding.
 */
export function parseQuery(input: string, queryRaw: string | undefined): Record<string, string> {
  return valueOrThrow(parseQueryEither(input, queryRaw));
}

/**
 * Decodes one part of a URL: a Right of the decoded part, or a Left of a malformed ParseError for
 * the whole input.
 *
 * @param input The raw URL being parsed.
 * @param raw The part to decode.
 * @returns A Right of the decoded part, or a Left when it is not valid percent-encoding.
 */
export function decodePart(input: string, raw: string): Either<string, ParseError> {
  try {
    return Right.of<string, ParseError>(decodeURIComponent(raw));
  } catch {
    return Left.of<ParseError, string>(new ParseError("MALFORMED", input, raw));
  }
}

/**
 * Decodes one part of a URL, or throws a malformed ParseError for the whole input. The builder's
 * public methods throw, so this is the edge where a Left becomes a throw.
 *
 * @param input The raw URL being parsed.
 * @param raw The part to decode.
 * @returns The decoded part.
 * @throws ParseError with reason malformed, when the part is not valid percent-encoding.
 */
export function decodeOrThrow(input: string, raw: string): string {
  return valueOrThrow(decodePart(input, raw));
}

/**
 * Splits at the first `separator`: the part before it, and the part after it, if there is one.
 *
 * @param text The text to split.
 * @param separator The character to split at.
 * @returns The part before the separator, and the part after it, or undefined when there is none.
 */
export function splitOnce(text: string, separator: string): [string, string | undefined] {
  const at = text.indexOf(separator);
  return at === -1 ? [text, undefined] : [text.slice(0, at), text.slice(at + 1)];
}

/**
 * The AppPath a URL names, matched from the root of the tree. The whole path must reach a route.
 *
 * @param root The root route of the tree.
 * @param url The URL, such as `"/todos/7?tab=done#top"`.
 * @returns A Right of the app path the URL names, or a Left of the ParseError when no route takes
 *   the whole path, or a part is malformed.
 */
export function parseAppPath(root: Route, url: string): Either<AppPath, ParseError> {
  const [beforeFragment, fragmentRaw] = splitOnce(url, "#");
  const [pathRaw, queryRaw] = splitOnce(beforeFragment, "?");
  return flatMap(sequence(splitSlashes(pathRaw)
    .map((segment) => decodePart(url, segment))), (values) =>
    flatMap(levelsFor(root, url, values), (levels) =>
      flatMap(optionalPart(url, fragmentRaw), (fragment) =>
        map(parseQueryEither(url, queryRaw), (query) => {
          // A segment under a lazy route whose children are not loaded is taken as written: the
          // navigation that loads the children checks it.
          const segments: Segment[] = levels.flatMap((level) => [
            ...segmentsFor(level.route, level.segments),
            ...(level.unchecked ?? []).map((value): Segment => ({ kind: "segment", value })),
          ]);
          return makeAppPath(segments, query, fragment);
        }))));
}

/** The levels a URL's segments match, root first. */
type Levels = NonNullable<ReturnType<typeof levelsOf>>;

/**
 * The levels the decoded values match, or a Left of the NO_ROUTE ParseError when no route takes
 * them.
 *
 * @param root The root route of the tree.
 * @param url The raw URL, for the error.
 * @param values The decoded segments.
 * @returns A Right of the matched levels, or a Left when no route takes them.
 */
function levelsFor(
  root: Route,
  url: string,
  values: readonly string[],
): Either<Levels, ParseError> {
  const levels = levelsOf(root, values);
  return levels === undefined
    ? Left.of<ParseError, Levels>(new ParseError("NO_ROUTE", url, values[values.length - 1] ?? ""))
    : Right.of<Levels, ParseError>(levels);
}

/**
 * A decoded optional part of a URL, such as the fragment: a Right of undefined when the URL has
 * none.
 *
 * @param url The raw URL, for errors.
 * @param raw The raw part, or undefined when the URL has none.
 * @returns A Right of the decoded part, or of undefined; or a Left when it is malformed.
 */
function optionalPart(
  url: string,
  raw: string | undefined,
): Either<string | undefined, ParseError> {
  return raw === undefined
    ? Right.of<string | undefined, ParseError>(undefined)
    : decodePart(url, raw);
}
