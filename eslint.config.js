// ESLint: Tinker's formatter (and, later, its linter).
//
// Formatting comes from @stylistic (`npm run format` fixes what it can).
// typescript-eslint only provides the parser: it reads TypeScript through
// the TypeScript 6 API (`typescript` in package.json), since TypeScript 7
// (`typescript7`, used by the build and typecheck scripts) has no API.

import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import stylistic from "@stylistic/eslint-plugin";
import jsdoc from "eslint-plugin-jsdoc";
import publicDocs from "./scripts/eslint-rules/public-docs.js";
import tseslint from "typescript-eslint";

// The packages that must document each function and method (`@param` and `@returns` in TSDoc).
// A package joins this list when all its functions and methods are documented.
const DOCUMENTED_PACKAGES = [
  "packages/functional/src",
  "packages/router/src",
  "packages/forms/src",
  "packages/i18n/src",
  "packages/ssr/src",
];

export default [
  { ignores: ["**/dist/", "**/dist-server/", "**/.vercel/", "coverage/", "**/node_modules/", ".bench/", "**/*.template-check.ts"] },
  // A disable comment that no longer disables anything is an error too.
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  {
    files: ["**/*.ts", "**/*.js"],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: "latest",
      sourceType: "module",
    },
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: {
      // No `any`. To use one on purpose, say so where it is used:
      //   // eslint-disable-next-line @typescript-eslint/no-explicit-any -- why
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  // Each function and method of a documented package has TSDoc: its description, a `@param` for
  // each parameter, and `@returns` when it returns a value. Tests and inline callbacks are exempt.
  {
    files: DOCUMENTED_PACKAGES.map((dir) => `${dir}/**/*.ts`),
    ignores: ["**/*.test.ts"],
    plugins: { jsdoc, tinker: { rules: { "public-docs": publicDocs } } },
    rules: {
      "jsdoc/require-jsdoc": ["error", {
        require: { FunctionDeclaration: true, MethodDefinition: true },
        contexts: [],
      }],
      "jsdoc/require-param": "error",
      "jsdoc/require-returns": "error",
      "jsdoc/require-throws": "error",
      "tinker/public-docs": "error",
    },
  },
  // The resource module documents each exported function with an `@example`, which the
  // overloads carry: the examples are what a reader copies. Tests are exempt.
  {
    files: ["packages/core/src/resource/*.ts"],
    ignores: ["**/*.test.ts"],
    plugins: { jsdoc },
    rules: {
      "jsdoc/require-jsdoc": ["error", {
        require: { FunctionDeclaration: false },
        contexts: ["ExportNamedDeclaration > FunctionDeclaration"],
      }],
      "jsdoc/require-example": ["error", {
        contexts: ["ExportNamedDeclaration > TSDeclareFunction", "ExportNamedDeclaration > FunctionDeclaration"],
      }],
    },
  },
  // Disable comments must name their rules and give a reason (after `--`).
  comments.recommended,
  {
    rules: {
      "@eslint-community/eslint-comments/require-description": "error",
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
    },
  },
  stylistic.configs.customize({
    indent: 2,
    quotes: "double",
    semi: true,
    commaDangle: "always-multiline",
    braceStyle: "1tbs",
    arrowParens: true,
    jsx: false,
  }),
  {
    rules: {
      // A chain of calls goes one call per line: `a.b()` stays, `a.b().c()` breaks.
      "@stylistic/newline-per-chained-call": ["error", { ignoreChainWithDepth: 1 }],
      // Long lines are reported, not rewrapped: break them by hand.
      "@stylistic/max-len": [
        "error",
        {
          code: 100,
          ignoreUrls: true,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
          ignoreRegExpLiterals: true,
        },
      ],
    },
  },
];
