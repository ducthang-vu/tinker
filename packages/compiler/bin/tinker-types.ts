// The command: `tinker-types [--check] [--tsc <command>] <file-or-folder>...` writes the type check
// files of the templates in the given files, or under the given folders (see
// src/types/write-checks.ts). With `--check` it then runs `tsc --noEmit` (or the given command) and
// prints its errors, those of a check file at their place in the template (see
// src/types/template-errors.ts). Its only work is reading the arguments, running the command and
// setting the exit code, so it is not measured for coverage.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { templateErrorsOf } from "../src/types/template-errors.ts";
import { sourceFilesUnder, writeChecks } from "../src/types/write-checks.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    check: { type: "boolean", default: false },
    tsc: { type: "string", default: "tsc" },
  },
});

const output = {
  log: (line: string) => console.log(line),
  error: (line: string) => console.error(line),
};
const written = await writeChecks(sourceFilesUnder(positionals), output);

if (written !== 0 || !values.check) {
  process.exitCode = written;
} else {
  const tsc = spawnSync(`${values.tsc} --noEmit --pretty false`, { shell: true, encoding: "utf8" });
  process.stdout.write(templateErrorsOf(tsc.stdout, (path) => readFileSync(path, "utf8")));
  process.stderr.write(tsc.stderr);
  process.exitCode = tsc.status ?? 1;
}
