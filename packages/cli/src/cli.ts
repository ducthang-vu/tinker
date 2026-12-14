// The `tinker` command:
//
//   tinker new <name> [--dir <parent>]           writes a new Tinker app into `<parent>/<name>`
//   tinker dev [--port <n>] [--base <path>]      serves the app in the current folder
//   tinker build [--base <path>] [--locale <c>]  builds the app in the current folder into dist/
//     [--ssr]                                    and its server into dist-server/
//
// `new` uses the current folder as its parent unless `--dir` gives one. `--port` and `--base` may
// be written `-p` for the port. `--base` is the folder the app is served under, as a path that
// starts and ends with `/`, such as `/tinker/`; it defaults to `/`. The result of `run` is the
// exit code: 0 when the command succeeded, 1 when `dev` or `build` failed, and 2 for a usage or
// input error, with the message on stderr. `dev` returns once the server is listening.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { type ParseArgsOptionsConfig, parseArgs } from "node:util";
import { createApp, DEFAULT_PREFIX } from "./new.ts";
import { DEFAULT_TEST_RUNNER, type TestRunner } from "./templates.ts";
import { apply, plan } from "./generate.ts";
import { catalogDrift } from "./i18n-check.ts";
import { statusReport } from "./i18n-status.ts";
import { readI18n } from "./i18n.ts";
import { type AppOptions, buildApp, extractApp, previewApp, serveApp } from "./vite-commands.ts";

/** Where the command writes its messages. */
export interface Output {
  readonly log: (line: string) => void;
  readonly error: (line: string) => void;
}

const USAGE = "Usage: tinker new <name> [--dir <parent>] [--prefix <prefix>] [--test-runner <vitest|node>] [--install] | tinker dev [--port <n>] [--base <path>] | tinker build [--base <path>] [--locale <code>] [--ssr] | tinker preview [--port <n>] [--base <path>] [--ssr] | tinker generate <kind> <name> | tinker extract-i18n [--xliff <1.2|2.0>] [--check] | tinker i18n-status [--check]";

/** What `tinker --help` prints: each command, and what it does. */
const HELP = `${USAGE.replace("Usage: ", "Usage:\n  ")
  .replaceAll(" | ", "\n  ")}

Commands:
  new <name>      write a new Tinker app into <parent>/<name> (the current folder, or --dir)
  dev             serve the app in the current folder, until it is stopped
  build           build the app in the current folder into dist/ (one build per locale when
                  tinker.json has i18n settings)
  preview         serve the built dist/ folder, until it is stopped (run build first)
  generate <kind> <name>  write a component, directive, service or function into src/<name>/, and
                          register it in src/app.ts (--dry-run plans it without writing)
  extract-i18n    write the messages of the app's templates to i18n/messages.xlf (needs i18n in
                  tinker.json)
  i18n-status     how many messages each locale has translated, and which are missing (needs i18n
                  in tinker.json; reads the catalogs, builds nothing; --check fails if one is not
                  complete)

Options:
  -p, --port <n>  the port, a number from 1 to 65535 (dev and preview)
  --base <path>   the folder the app is served under, such as /tinker/ (dev, build, preview);
                  TINKER_BASE gives it when --base is not given
  --locale <code> build only this locale, one of i18n.locales in tinker.json (build)
  --ssr           also build the server into dist-server/, from src/main.server.ts and
                  src/server.ts (build); run that server instead of serving dist/ (preview)
  --xliff <v>     the XLIFF version of the catalog: 2.0 (the default) or 1.2 (extract-i18n)
  --check         write nothing: fail when a catalog is out of date (extract-i18n), or when a
                  locale is not fully translated (i18n-status)
  --dir <parent>  the folder to write the new app into (new)
  --prefix <p>    the prefix of the app's component selectors, default app (new)
  --test-runner <r>  the test runner: vitest (the default) or node (new)
  --install       run npm install in the new app (new)
  -h, --help      print this help
  -v, --version   print the version`;

/**
 * The version of this package. The code is bundled into `dist/assets/` in a build, so the package
 * is found by walking up from this file to the folder whose package.json is this package's.
 */
function versionOf(): string {
  return findVersion(dirname(fileURLToPath(import.meta.url)));
}

/** The version in the package.json of `@tinker/cli`, found from `folder` upward. */
export function findVersion(folder: string): string {
  for (let current = folder; ; current = dirname(current)) {
    const file = join(current, "package.json");
    if (existsSync(file)) {
      const manifest = JSON.parse(readFileSync(file, "utf8")) as { name?: string; version: string };
      if (manifest.name === "@tinker/cli") {
        return manifest.version;
      }
    }
    if (dirname(current) === current) {
      throw new Error("The version of @tinker/cli could not be found");
    }
  }
}

/** The options `dev` and `build` take, besides `--base`, which both take. */
const BASE_OPTION = { base: { type: "string" } } as const;
const PORT_OPTION = { port: { type: "string", short: "p" } } as const;
/** The locale `build` makes, when the app has i18n settings. */
const LOCALE_OPTION = { locale: { type: "string" } } as const;
const SSR_OPTION = { ssr: { type: "boolean" } } as const;

/** Runs the command with its arguments (without the program name). Returns the exit code. */
export async function run(args: readonly string[], output: Output): Promise<number> {
  const [command, ...rest] = args;
  if (command === undefined || command === "--help" || command === "-h" || command === "help") {
    output.log(HELP);
    return 0;
  }
  if (command === "--version" || command === "-v") {
    output.log(versionOf());
    return 0;
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    output.log(HELP);
    return 0;
  }
  const handler = COMMANDS.get(command) ?? unknownCommand(command);
  return handler(rest, output);
}

/** A command: runs with its arguments (without the command name), and resolves to its exit code. */
type Command = (args: readonly string[], output: Output) => number | Promise<number>;

/** The commands by name. */
const COMMANDS: ReadonlyMap<string, Command> = new Map<string, Command>([
  ["new", newApp],
  ["dev", (rest, output) => appCommand(rest, output, { ...PORT_OPTION, ...BASE_OPTION }, (options) =>
    serveApp(process.cwd(), options))],
  ["generate", generateCommand],
  ["extract-i18n", extractCommand],
  ["i18n-status", i18nStatusCommand],
  ["preview", (rest, output) => appCommand(rest, output, { ...PORT_OPTION, ...BASE_OPTION, ...SSR_OPTION }, (options) =>
    previewApp(process.cwd(), options))],
  ["build", (rest, output) => appCommand(rest, output, { ...BASE_OPTION, ...LOCALE_OPTION, ...SSR_OPTION }, (parsed) =>
    buildApp(process.cwd(), parsed))],
]);

/**
 * The command for a name that no command has: it reports the name and the usage, and exits with 2.
 *
 * @param name The name the user typed.
 * @returns The command, which reports the name when it runs.
 */
function unknownCommand(name: string): Command {
  return (_args, output) => {
    output.error(`Unknown command "${name}". ${USAGE}`);
    return 2;
  };
}

/**
 * Runs `action`, and resolves to its exit code. When it throws, the message is written and the
 * exit code is `code`.
 *
 * @param output Where the message goes.
 * @param code The exit code for a throw.
 * @param action The command's work.
 * @returns The exit code of `action`, or `code` when it throws.
 */
async function failsWith(
  output: Output,
  code: number,
  action: () => number | Promise<number>,
): Promise<number> {
  try {
    return await action();
  } catch (error) {
    output.error((error as Error).message);
    return code;
  }
}

function newApp(args: readonly string[], output: Output): Promise<number> {
  return failsWith(output, 2, () => {
    const { values, positionals } = parseArgs({
      args,
      options: {
        "dir": { type: "string" },
        "prefix": { type: "string" },
        "test-runner": { type: "string" },
        "install": { type: "boolean" },
      },
      allowPositionals: true,
      strict: true,
    });
    const [name, ...extra] = positionals;
    if (name === undefined || extra.length > 0) {
      output.error(USAGE);
      return 2;
    }
    const folder = createApp(
      name,
      values.dir ?? ".",
      values.prefix ?? DEFAULT_PREFIX,
      (values["test-runner"] ?? DEFAULT_TEST_RUNNER) as TestRunner,
    );
    if (values.install) {
      output.log(`Created ${folder}. Installing its packages...`);
      const install = spawnSync("npm", ["install"], { cwd: folder, stdio: "inherit" });
      if (install.status !== 0) {
        output.error(`npm install failed in ${folder}: run it there, then npm run dev`);
        return 1;
      }
      output.log(`Installed. Run \`npm run dev\` in ${folder}.`);
      return 0;
    }
    output.log(`Created ${folder}. Run \`npm install\` there, then \`npm run dev\`.`);
    return 0;
  });
}

/**
 * `tinker extract-i18n [--xliff <1.2|2.0>] [--check]`: writes the source catalog of the app's
 * messages; with `--check`, writes nothing and fails when a catalog is out of date.
 */
async function extractCommand(args: readonly string[], output: Output): Promise<number> {
  let version: "1.2" | "2.0";
  let check: boolean;
  try {
    const { values, positionals } = parseArgs({
      args,
      options: { xliff: { type: "string" }, check: { type: "boolean" } },
      allowPositionals: true,
      strict: true,
    });
    if (positionals.length > 0) {
      output.error(USAGE);
      return 2;
    }
    version = parseXliff(values.xliff);
    check = values.check === true;
  } catch (error) {
    output.error((error as Error).message);
    return 2;
  }
  return failsWith(output, 1, async () => {
    if (check) {
      const drift = await catalogDrift(process.cwd(), () => extractApp(process.cwd(), version));
      if (drift.length > 0) {
        output.error(`The catalogs are out of date: ${drift.join(", ")}. Run tinker extract-i18n and commit the result.`);
        return 1;
      }
      output.log("The catalogs are up to date");
      return 0;
    }
    await extractApp(process.cwd(), version);
    output.log("Wrote the source catalog to i18n/messages.xlf");
    return 0;
  });
}

/**
 * `tinker i18n-status [--check]`: prints how far each locale's catalog has got, against the source;
 * with `--check`, fails when a locale is not fully translated.
 */
async function i18nStatusCommand(args: readonly string[], output: Output): Promise<number> {
  let check: boolean;
  try {
    const { values, positionals } = parseArgs({
      args,
      options: { check: { type: "boolean" } },
      allowPositionals: true,
      strict: true,
    });
    if (positionals.length > 0) {
      output.error(USAGE);
      return 2;
    }
    check = values.check === true;
  } catch (error) {
    output.error((error as Error).message);
    return 2;
  }
  return failsWith(output, 1, () => {
    const settings = readI18n(process.cwd());
    if (settings === undefined) {
      output.error("i18n-status needs i18n settings in tinker.json");
      return 1;
    }
    const report = statusReport(process.cwd(), settings);
    for (const line of report.lines) {
      output.log(line);
    }
    if (check && !report.complete) {
      output.error("Some locales are not fully translated. Translate the missing messages, then run tinker i18n-status again.");
      return 1;
    }
    return 0;
  });
}

/** The XLIFF version a `--xliff` value names: 2.0 by default, or 1.2. */
function parseXliff(value: string | undefined): "1.2" | "2.0" {
  if (value === undefined || value === "2.0") {
    return "2.0";
  }
  if (value === "1.2") {
    return "1.2";
  }
  throw new Error(`--xliff must be 1.2 or 2.0, got "${value}"`);
}

/**
 * Runs `dev` or `build`: its options are parsed and checked first (a bad one exits with 2), then
 * the command runs (a failure exits with 1). Nothing else may follow the options.
 */
/** `tinker generate <kind> <name> [--dry-run]`: writes the item and registers it, or plans it. */
function generateCommand(args: readonly string[], output: Output): Promise<number> {
  return failsWith(output, 2, () => {
    const { values, positionals } = parseArgs({
      args,
      options: { "dry-run": { type: "boolean" } },
      allowPositionals: true,
      strict: true,
    });
    const [kind, name, ...extra] = positionals;
    if (kind === undefined || name === undefined || extra.length > 0) {
      output.error(USAGE);
      return 2;
    }
    const planned = plan(process.cwd(), kind, name);
    const created = planned.files.map((file) => `  ${file.path}`);
    if (values["dry-run"]) {
      output.log(`Dry run: nothing is written. It would create:\n${created.join("\n")}`);
      if (planned.app !== undefined) {
        output.log(`and change ${planned.app.path} to:\n${planned.app.content}`);
      }
      return 0;
    }
    apply(process.cwd(), planned);
    output.log(`Created:\n${created.join("\n")}`);
    if (planned.app !== undefined) {
      output.log(`Registered it in ${planned.app.path}.`);
    }
    return 0;
  });
}

async function appCommand(
  args: readonly string[],
  output: Output,
  options: ParseArgsOptionsConfig,
  command: (options: AppOptions) => Promise<void>,
): Promise<number> {
  let parsed: AppOptions;
  try {
    const { values, positionals } = parseArgs({
      args,
      options,
      allowPositionals: true,
      strict: true,
    });
    if (positionals.length > 0) {
      output.error(USAGE);
      return 2;
    }
    const { port, base, locale, ssr } = values;
    parsed = {
      port: typeof port === "string" ? parsePort(port) : undefined,
      base: baseOf(typeof base === "string" ? base : undefined),
      locale: typeof locale === "string" ? locale : undefined,
      ssr: typeof ssr === "boolean" ? ssr : undefined,
    };
  } catch (error) {
    output.error((error as Error).message);
    return 2;
  }
  return failsWith(output, 1, async () => {
    await command(parsed);
    return 0;
  });
}

/** A port number: digits only, from 1 to 65535. */
function parsePort(value: string): number {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`--port must be a number from 1 to 65535, got "${value}"`);
  }
  return port;
}

/**
 * The base the app is served under: `--base` when it is given, else the `TINKER_BASE` variable, so
 * the dev server, the builds and the preview read one setting.
 *
 * @param option The value of `--base`, if the command line gave one.
 * @returns The base, or undefined when neither gives one.
 */
function baseOf(option: string | undefined): string | undefined {
  const value = option ?? process.env.TINKER_BASE;
  if (value === undefined || value === "") {
    return undefined;
  }
  return parseBase(value, option === undefined ? "TINKER_BASE" : "--base");
}

/**
 * A base path: it starts and ends with `/`.
 *
 * @param value The base to check.
 * @param source The option or variable it came from, for the error.
 * @returns The base.
 */
function parseBase(value: string, source = "--base"): string {
  if (!value.startsWith("/") || !value.endsWith("/")) {
    throw new Error(`${source} must start and end with "/", such as "/tinker/", got "${value}"`);
  }
  return value;
}
