// The Tinker template compiler's Vite plugin: checks the templates of an app's
// components at build time. Add it to the app's Vite config, listed before any
// decorator transform: the transform rewrites the decorators the check reads.
// It only checks by default; `emit: true` also replaces templates with their trees.

export { tinkerCompiler } from "./plugin.ts";
export { type TinkerAlias, type TinkerConfig, tinkerConfig } from "./vite.ts";
export { type CatalogProgress, catalogProgress } from "./i18n/progress.ts";
