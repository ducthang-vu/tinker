import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkEntryPoints, entryFiles } from "./entry-points.mjs";

const INDEX = "export * from \"./public_api.ts\";\n";

/** A repository in a temporary folder, holding `files` (path to content); removed after `run`. */
function withRepo(files, run) {
  const rootDir = mkdtempSync(path.join(os.tmpdir(), "tinker-entry-points-"));
  try {
    Object.entries(files)
      .forEach(([file, content]) => {
        mkdirSync(path.dirname(path.join(rootDir, file)), { recursive: true });
        writeFileSync(path.join(rootDir, file), content);
      });
    run(rootDir);
  } finally {
    rmSync(rootDir, { recursive: true, force: true });
  }
}

function manifest(name, exports) {
  return JSON.stringify({ name, exports });
}

/** A package `@x/lib` with a main entry and a testing entry, laid out as the check wants. */
const GOOD = {
  "packages/lib/package.json": manifest("@x/lib", {
    ".": { development: "./src/index.ts", default: "./dist/index.js" },
    "./testing": "./src/testing/index.ts",
    "./types": { types: "./dist/types.d.ts" },
  }),
  "packages/lib/src/index.ts": `// The entry point.\n\n${INDEX}`,
  "packages/lib/src/public_api.ts": "// The API.\nexport { a } from \"./lib/a.ts\";\n"
    + "export type { A } from \"./lib/a.ts\";\nexport * from \"./lib/b.ts\";\n",
  "packages/lib/src/index.test.ts": "import * as api from \"./index.ts\";\n",
  "packages/lib/src/lib/a.ts": "export const a = 1;\nexport type A = number;\n",
  "packages/lib/src/lib/b.ts": "export const b = 2;\n",
  "packages/lib/src/lib/a.test.ts": "import { a } from \"./a.ts\";\nimport { x } from \"@x/lib\";\n",
  "packages/lib/src/testing/index.ts": INDEX,
  "packages/lib/src/testing/public_api.ts": "export { a } from \"../lib/a.ts\";\n",
  "packages/lib/src/node_modules/dep/index.ts": "import \"../../index.ts\";\n",
  "packages/lib/src/notes.md": "import \"./index.ts\";\n",
  "packages/plain/README.md": "No package.json.\n",
  "packages/empty/package.json": JSON.stringify({ name: "@x/empty" }),
  "examples/app/main.ts": "import { a } from \"@x/lib\";\n",
};

test("lists the entry files a package's exports name, from source", () => {
  withRepo(GOOD, (rootDir) => {
    assert.deepEqual(
      entryFiles(rootDir)
        .map(({ specifier, file }) => [specifier, path.relative(rootDir, file)]),
      [
        ["@x/lib", path.join("packages", "lib", "src", "index.ts")],
        ["@x/lib/testing", path.join("packages", "lib", "src", "testing", "index.ts")],
      ],
    );
  });
});

test("a repository with no packages folder has no entry points", () => {
  withRepo({ "README.md": "" }, (rootDir) => {
    assert.deepEqual(checkEntryPoints(rootDir), []);
  });
});

test("accepts entry points laid out as index.ts over public_api.ts", () => {
  withRepo(GOOD, (rootDir) => {
    assert.deepEqual(checkEntryPoints(rootDir), []);
  });
});

test("reports an entry that is not an index.ts, or whose files are missing", () => {
  withRepo({
    "packages/a/package.json": manifest("@x/a", { ".": "./src/main.ts" }),
    "packages/a/src/main.ts": "export const a = 1;\n",
    "packages/b/package.json": manifest("@x/b", { ".": "./src/index.ts" }),
    "packages/c/package.json": manifest("@x/c", { ".": "./src/index.ts" }),
    "packages/c/src/index.ts": INDEX,
  }, (rootDir) => {
    assert.deepEqual(checkEntryPoints(rootDir), [
      "@x/a: its entry packages/a/src/main.ts is not an index.ts",
      "@x/b: its entry packages/b/src/index.ts does not exist",
      "@x/c: packages/c/src/public_api.ts does not exist",
    ]);
  });
});

test("reports an index.ts that does more than re-export its public_api.ts", () => {
  const cases = {
    a: "export * from \"./public_api.ts\";\nexport const extra = 1;\n",
    b: "export { a } from \"./public_api.ts\";\n",
    c: "export * from \"./lib/a.ts\";\n",
    d: "export type * from \"./public_api.ts\";\n",
    e: "export const a = 1;\n",
  };
  const files = Object.fromEntries(Object.entries(cases)
    .flatMap(([name, index]) => [
      [`packages/${name}/package.json`, manifest(`@x/${name}`, { ".": "./src/index.ts" })],
      [`packages/${name}/src/index.ts`, index],
      [`packages/${name}/src/public_api.ts`, "export { a } from \"./lib/a.ts\";\n"],
    ]));
  withRepo(files, (rootDir) => {
    assert.deepEqual(
      checkEntryPoints(rootDir),
      Object.keys(cases)
        .map((name) => `packages/${name}/src/index.ts: its only statement must be `
          + "export * from \"./public_api.ts\""),
    );
  });
});

test("reports each statement of a public_api.ts that is not a re-export", () => {
  withRepo({
    "packages/a/package.json": manifest("@x/a", { ".": "./src/index.ts" }),
    "packages/a/src/index.ts": INDEX,
    "packages/a/src/public_api.ts": "import { a } from \"./lib/a.ts\";\nexport { a };\n"
      + "export { b } from \"./lib/b.ts\";\nexport const c = 3;\n",
  }, (rootDir) => {
    assert.deepEqual(checkEntryPoints(rootDir), [1, 2, 4].map((line) =>
      `packages/a/src/public_api.ts:${line}: a public_api.ts holds only re-exports (export … from)`));
  });
});

test("reports a relative import of an entry point, from code, tests and other entries", () => {
  withRepo({
    ...GOOD,
    "packages/lib/src/lib/c.ts": "import { a } from \"../index.ts\";\n"
      + "export { b } from \"../public_api.ts\";\nconst later = import(\"../testing/index.ts\");\n"
      + "const named = import(name);\n",
    "packages/lib/src/lib/c.test.ts": "import * as api from \"../index.ts\";\n",
    "packages/lib/src/testing/public_api.ts": "export { a } from \"../index.ts\";\n",
    "packages/lib/src/testing/index.test.ts": "import * as api from \"../public_api.ts\";\n",
    "examples/app/main.ts": "import { a } from \"../../packages/lib/src/index.ts\";\n",
  }, (rootDir) => {
    const advice = "; import the file that declares the name";
    assert.deepEqual(checkEntryPoints(rootDir), [
      `packages/lib/src/lib/c.test.ts:1: imports the entry point packages/lib/src/index.ts${advice}`,
      `packages/lib/src/lib/c.ts:1: imports the entry point packages/lib/src/index.ts${advice}`,
      `packages/lib/src/lib/c.ts:2: imports the entry point packages/lib/src/public_api.ts${advice}`,
      "packages/lib/src/lib/c.ts:3: imports the entry point packages/lib/src/testing/index.ts"
      + advice,
      "packages/lib/src/testing/index.test.ts:1: imports the entry point"
      + ` packages/lib/src/public_api.ts${advice}`,
      "packages/lib/src/testing/public_api.ts:1: imports the entry point"
      + ` packages/lib/src/index.ts${advice}`,
      `examples/app/main.ts:1: imports the entry point packages/lib/src/index.ts${advice}`,
    ]);
  });
});
