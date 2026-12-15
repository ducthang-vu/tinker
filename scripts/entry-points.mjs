// Checks the layout of the packages' entry points (see CONVENTIONS.md, "Entry points").
//
// An entry point is a file that a package's `exports` names (the `development` condition, or
// the plain string). Each one is an `index.ts` whose only statement is
// `export * from "./public_api.ts"`, and the `public_api.ts` beside it holds only re-exports
// (`export … from`). The code is elsewhere in the package.
//
// No file imports an entry point's `index.ts` or `public_api.ts` by a relative path: code imports
// the file that declares a name, and an entry point reaches another by its package specifier.
// Two imports are allowed: an `index.ts` importing its own `public_api.ts`, and the `index.test.ts`
// beside an entry point, which pins its exports, importing `./index.ts`.
//
// `npm run entry-points:check` prints each problem and fails when there is one.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import * as ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** The folders whose TypeScript files may import an entry point. */
const SOURCE_DIRS = ["packages", "examples"];
const SKIPPED_DIRS = new Set(["node_modules", "dist"]);
const TYPESCRIPT = /\.(?:ts|tsx|mts|cts)$/;

function compareText(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function toRepoPath(rootDir, fileName) {
  return path.relative(rootDir, fileName)
    .split(path.sep)
    .join("/");
}

/** The entry files of every package under `rootDir/packages`, with the specifier of each. */
export function entryFiles(rootDir) {
  const packagesDir = path.join(rootDir, "packages");
  if (!existsSync(packagesDir)) return [];
  return readdirSync(packagesDir)
    .sort(compareText)
    .flatMap((dir) => {
      const manifestPath = path.join(packagesDir, dir, "package.json");
      if (!existsSync(manifestPath)) return [];
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      return Object.entries(manifest.exports ?? {})
        .flatMap(([key, target]) => {
          const source = typeof target === "string" ? target : target.development;
          if (source === undefined) return [];
          const specifier = key === "." ? manifest.name : `${manifest.name}${key.slice(1)}`;
          return [{ specifier, file: path.join(packagesDir, dir, source) }];
        });
    });
}

function parse(file) {
  return ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
}

function isReExport(statement) {
  return ts.isExportDeclaration(statement) && statement.moduleSpecifier !== undefined;
}

/** The problems of one entry point's `index.ts` and `public_api.ts`. */
function entryProblems(rootDir, { specifier, file }) {
  const label = toRepoPath(rootDir, file);
  if (path.basename(file) !== "index.ts") {
    return [`${specifier}: its entry ${label} is not an index.ts`];
  }
  if (!existsSync(file)) return [`${specifier}: its entry ${label} does not exist`];
  const publicApi = path.join(path.dirname(file), "public_api.ts");
  const publicLabel = toRepoPath(rootDir, publicApi);
  if (!existsSync(publicApi)) return [`${specifier}: ${publicLabel} does not exist`];

  const index = parse(file).statements;
  const indexIsOneLine = index.length === 1
    && isReExport(index[0])
    && index[0].exportClause === undefined
    && !index[0].isTypeOnly
    && index[0].moduleSpecifier.text === "./public_api.ts";
  const notReExports = parse(publicApi).statements
    .filter((statement) => !isReExport(statement));
  return [
    ...(indexIsOneLine ? [] : [`${label}: its only statement must be export * from "./public_api.ts"`]),
    ...notReExports.map((statement) => {
      const { line } = statement.getSourceFile()
        .getLineAndCharacterOfPosition(statement.getStart());
      return `${publicLabel}:${line + 1}: a public_api.ts holds only re-exports (export … from)`;
    }),
  ];
}

/** Every TypeScript file under the source folders of `rootDir`. */
function sourceFiles(rootDir) {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => compareText(a.name, b.name))
    .flatMap((entry) => {
      if (entry.isDirectory()) {
        return SKIPPED_DIRS.has(entry.name) ? [] : walk(path.join(dir, entry.name));
      }
      return TYPESCRIPT.test(entry.name) ? [path.join(dir, entry.name)] : [];
    });
  return SOURCE_DIRS.map((dir) => path.join(rootDir, dir))
    .filter((dir) => existsSync(dir))
    .flatMap(walk);
}

/** The relative module specifiers a file imports, re-exports or loads, with their lines. */
function relativeImports(sourceFile) {
  const found = [];
  const visit = (node) => {
    const specifier = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      ? node.moduleSpecifier
      : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
        ? node.arguments[0]
        : undefined;
    if (specifier !== undefined && ts.isStringLiteralLike(specifier)
      && specifier.text.startsWith(".")) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(specifier.getStart());
      found.push({ text: specifier.text, line: line + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

/** Whether `file` may import `target` (an entry's index.ts or public_api.ts) by a relative path. */
function isAllowedImport(file, target) {
  const sameDir = path.dirname(file) === path.dirname(target);
  return sameDir && (
    (path.basename(file) === "index.ts" && path.basename(target) === "public_api.ts")
    || (path.basename(file) === "index.test.ts" && path.basename(target) === "index.ts")
  );
}

/** The imports, anywhere in the source folders, of an entry point by a relative path. */
function importProblems(rootDir, entries) {
  const entryFilesSet = new Set(entries.flatMap(({ file }) => [
    file,
    path.join(path.dirname(file), "public_api.ts"),
  ]));
  return sourceFiles(rootDir)
    .flatMap((file) => relativeImports(parse(file))
      .map(({ text, line }) => ({ line, target: path.resolve(path.dirname(file), text) }))
      .filter(({ target }) => entryFilesSet.has(target) && !isAllowedImport(file, target))
      .map(({ line, target }) => `${toRepoPath(rootDir, file)}:${line}: imports the entry point `
        + `${toRepoPath(rootDir, target)}; import the file that declares the name`));
}

/** Every problem with the entry points of the repository at `rootDir`. */
export function checkEntryPoints(rootDir) {
  const entries = entryFiles(rootDir);
  return [
    ...entries.flatMap((entry) => entryProblems(rootDir, entry)),
    ...importProblems(rootDir, entries.filter(({ file }) => path.basename(file) === "index.ts")),
  ];
}

const scriptPath = process.argv[1] === undefined ? undefined : path.resolve(process.argv[1]);
if (scriptPath === fileURLToPath(import.meta.url)) {
  const problems = checkEntryPoints(ROOT);
  problems.forEach((problem) => process.stderr.write(`${problem}\n`));
  if (problems.length > 0) {
    process.exitCode = 1;
  } else {
    process.stdout.write("Every entry point is an index.ts over its public_api.ts\n");
  }
}
