// The errors of `tinker-types --check`: TypeScript reports an error in a check file at its line
// there, and each node's checks follow a comment that says where the node is in the template (see
// template-check.ts). An error is moved to that place, so it reads as an error in the template.

import { basename, dirname, join } from "node:path";

/** An error line of `tsc --pretty false` in a check file: its file, line and message. */
const CHECK_FILE_ERROR = /^(?<file>.+)\.template-check\.ts\((?<line>\d+),\d+\): (?<message>.*)$/u;

/** A place comment: `// page.ts:12:5 <p>`, or `// line 3, column 5 of the template <p>`. */
const PLACE = /^\s*\/\/ (?<place>\S+:\d+:\d+|line \d+, column \d+ of the template)(?: (?<tag><\S+>))?$/u;

/** The function that checks a component's template: `export function check_Page(...)`. */
const CHECK_FUNCTION = /^export function check_(?<name>\w+)\(/u;

/**
 * The output of `tsc --pretty false`, with each error in a check file moved to the template it
 * checks: `src/page.ts:12:5: error TS2339: ... (template of Page, <p>)`. Other lines, and an error
 * in a check file before any node's comment, are kept as they are.
 *
 * @param output What `tsc` wrote.
 * @param readFile Reads a check file, by the path `tsc` gave.
 * @returns The output, with the errors of check files at their places.
 */
export function templateErrorsOf(output: string, readFile: (path: string) => string): string {
  const files = new Map<string, readonly string[]>();
  const linesOf = (path: string): readonly string[] => {
    const lines = files.get(path) ?? readFile(path)
      .split("\n");
    files.set(path, lines);
    return lines;
  };
  return output
    .split("\n")
    .map((line) => {
      const found = CHECK_FILE_ERROR.exec(line)?.groups;
      if (found === undefined) {
        return line;
      }
      const source = found["file"]!;
      const lines = linesOf(`${source}.template-check.ts`);
      return placed(source, lines, Number(found["line"]), found["message"]!) ?? line;
    })
    .join("\n");
}

/**
 * An error of a check file at its place in the template, or nothing when no node's comment comes
 * before its line.
 *
 * @param source The source file's path without `.ts`, as `tsc` gave the check file's.
 * @param lines The check file's lines.
 * @param line The error's line, from 1.
 * @param message The error, such as `error TS2339: ...`.
 * @returns The error at its place.
 */
function placed(
  source: string,
  lines: readonly string[],
  line: number,
  message: string,
): string | undefined {
  const before = lines.slice(0, line - 1)
    .reverse();
  const place = before.map((text) => PLACE.exec(text)?.groups)
    .find((groups) => groups !== undefined);
  if (place === undefined) {
    return undefined;
  }
  const name = before.map((text) => CHECK_FUNCTION.exec(text)?.groups?.["name"])
    .find((found) => found !== undefined);
  const where = [`template of ${name ?? basename(source)}`, place["tag"]].filter(Boolean)
    .join(", ");
  const at = place["place"]!;
  return at.startsWith("line ")
    ? `${source}.ts: ${message} (${where}, ${at})`
    : `${join(dirname(source), at)}: ${message} (${where})`;
}
