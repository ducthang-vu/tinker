// The app commands, over Vite: `tinker dev` serves the app in `root`, `tinker build` builds it
// into its `dist` folder, and `tinker preview` serves that built folder. Vite is a dependency of
// this package, not of the app, so an app never names it: its config is the Tinker preset (see
// the `tinkerConfig` of @tinker/compiler).

import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { build, createServer, preview, type Plugin } from "vite";
import { buildServer, previewServer, requireServerSources } from "./ssr-commands.ts";
import { type I18nSettings, localeBuilds, type LocaleBuild, readI18n } from "./i18n.ts";

/** The name of the Tinker compiler's plugin, which the app's Vite config must include. */
const COMPILER_PLUGIN = "tinker:compile-templates";

/**
 * A Vite plugin that stops a build or a server whose config has no Tinker compiler. Without it the
 * templates are not compiled: an extraction then writes no catalog, and a build translates nothing,
 * and both look as if they worked.
 *
 * @param root The folder of the app, whose vite.config.ts should hold the preset.
 * @returns The plugin.
 */
function requireCompiler(root: string): Plugin {
  return {
    name: "tinker-require-compiler",
    configResolved(config) {
      if (!config.plugins.some((plugin) => plugin.name === COMPILER_PLUGIN)) {
        throw new Error(
          `${join(root, "vite.config.ts")} has no Tinker compiler: add the preset from @tinker/compiler `
          + "(tinkerConfig().plugins) to its plugins",
        );
      }
    },
  };
}

/** A page of the app in one locale: its code, and the URL path it is served at, such as `/fr/`. */
interface LocalePage {
  readonly locale: string;
  readonly href: string;
}

/**
 * The `<link rel="alternate">` tags that tell search engines where each locale's page is: one
 * `hreflang` per locale, and `x-default` for the source locale, which serves a visitor whose
 * language is none of them.
 *
 * @param pages The page of each configured locale.
 * @param sourceLocale The locale the templates are written in.
 * @returns The tags, one per line.
 */
function alternateLinks(pages: readonly LocalePage[], sourceLocale: string): string {
  // The source locale is one of the configured locales (parseI18n requires it), so it has a page.
  const source = pages.find((page) => page.locale === sourceLocale)!;
  const tags = pages.map((page) => `<link rel="alternate" hreflang="${page.locale}" href="${page.href}">`);
  tags.push(`<link rel="alternate" hreflang="x-default" href="${source.href}">`);
  return tags.join("\n");
}

/**
 * A Vite plugin that writes the locale of a build as the `lang` of its page, so the page of a
 * locale says the language it is written in, and links the page to the pages of the other locales.
 *
 * @param locale The locale of the build, such as `fr`.
 * @param alternates The pages of every configured locale, the build's own included.
 * @returns The plugin.
 */
function htmlLang(locale: string, alternates: string): Plugin {
  return {
    name: "tinker-html-lang",
    transformIndexHtml: (html) => html
      .replace(/<html lang="[^"]*"/, `<html lang="${locale}"`)
      .replace("</head>", `${alternates}\n</head>`),
  };
}

/**
 * The globals of the app for one locale: the locale (`__TINKER_LOCALE__`, which `@tinker/i18n`
 * reads) and the configured locales, as `{ id, path }` (`__TINKER_LOCALES__`), so the app can list
 * them without reading tinker.json.
 *
 * @param settings The i18n settings of the app.
 * @param locale The locale of the build, such as `fr`.
 * @returns The globals and their values, as code.
 */
function appGlobals(settings: I18nSettings, locale: string): Record<string, string> {
  const locales = settings.locales.map((entry) => ({ id: entry.locale, path: entry.path }));
  return {
    __TINKER_LOCALE__: JSON.stringify(locale),
    __TINKER_LOCALES__: JSON.stringify(locales),
  };
}

/**
 * The Vite `define` of a build of `locale`, from `appGlobals`.
 *
 * @param settings The i18n settings of the app.
 * @param locale The locale of the build.
 * @returns The `define` option, to spread into Vite's config.
 */
function localeDefine(
  settings: I18nSettings,
  locale: string,
): { readonly define: Record<string, string> } {
  return { define: appGlobals(settings, locale) };
}

/**
 * A Vite plugin that substitutes the app's globals in the modules of the dev server. Vite's
 * `define` does not reach the app's source while serving, so a dev server would read the globals as
 * unset. It runs after the TypeScript is stripped, so the `declare` lines of the app are gone.
 *
 * @param globals The globals and their values, as code (see `appGlobals`).
 * @returns The plugin.
 */
function devGlobals(globals: Readonly<Record<string, string>>): Plugin {
  return {
    name: "tinker-dev-globals",
    apply: "serve",
    enforce: "post",
    transform(code, id) {
      if (id.includes("/node_modules/") || !/\.[cm]?[jt]sx?(\?|$)/.test(id)) {
        return null;
      }
      let out = code;
      for (const [name, value] of Object.entries(globals)) {
        out = out.replaceAll(name, value);
      }
      return out === code ? null : { code: out, map: null };
    },
  };
}

/**
 * The options of the commands: the dev server's port, the folder the app is served under, the
 * one locale to build (`build` only, and only for an app with i18n settings), and whether to build
 * or run the server too (`build` and `preview`).
 */
export interface AppOptions {
  readonly port?: number | undefined;
  readonly base?: string | undefined;
  readonly locale?: string | undefined;
  readonly ssr?: boolean | undefined;
}

/** Serves the app in `root` with Vite's dev server. It keeps running until the process stops. */
export async function serveApp(
  root: string,
  options: AppOptions = {},
): Promise<void> {
  const settings = readI18n(root);
  const globals = settings === undefined
    ? []
    : [devGlobals(appGlobals(settings, settings.sourceLocale))];
  const server = await createServer({
    root,
    ...(options.base !== undefined && { base: options.base }),
    plugins: [requireCompiler(root), ...globals],
    server: { ...(options.port !== undefined && { port: options.port }) },
  });
  await server.listen();
  server.printUrls();
}

/**
 * Builds the app in `root`. Without i18n settings in its tinker.json, that is one build into
 * `dist`, served under `options.base`. With them, it is one build per locale, each under its own
 * path and written to `dist/<path>` (the root locale to `dist`), or only `options.locale` when it
 * is given. Each output folder is cleared before its build, and no other output is touched.
 *
 * @param root The folder of the app.
 * @param options The base, and the one locale to build.
 * @throws If `options.locale` is given and the app has no i18n settings, or is not one of them;
 *   or if a settings file is wrong; or if the catalog of a locale other than the source locale is
 *   missing. Nothing is written when it throws.
 */
export async function buildApp(
  root: string,
  options: AppOptions = {},
): Promise<void> {
  const settings = readI18n(root);
  if (options.ssr === true) {
    requireServerSources(root);
  }
  if (settings === undefined) {
    if (options.locale !== undefined) {
      throw new Error("--locale needs i18n settings in tinker.json");
    }
    await build({
      root,
      ...(options.base !== undefined && { base: options.base }),
      build: { outDir: "dist" },
      plugins: [requireCompiler(root)],
    });
    if (options.ssr === true) {
      const base = options.base ?? "/";
      await buildServer(root, {
        base,
        builds: [{ path: "", base, define: {} }],
        paths: [""],
        plugins: [requireCompiler(root)],
      });
    }
    return;
  }
  const base = options.base ?? "/";
  const builds = localeBuilds(settings, base, options.locale);
  // Every page links to the pages of all the locales, even when only one locale is built.
  const pages = localeBuilds(settings, base)
    .map((entry) => ({ locale: entry.locale, href: entry.base }));
  const alternates = alternateLinks(pages, settings.sourceLocale);
  requireCatalogs(root, settings, builds);
  clearOutputs(root, settings, builds);
  for (const entry of builds) {
    await build({
      root,
      base: entry.base,
      build: { outDir: entry.outDir, emptyOutDir: false },
      ...localeDefine(settings, entry.locale),
      plugins: [requireCompiler(root), htmlLang(entry.locale, alternates)],
    });
  }
  if (options.ssr === true) {
    await buildServer(root, {
      base,
      builds: builds.map((entry) => ({
        path: entry.path,
        base: entry.base,
        define: appGlobals(settings, entry.locale),
      })),
      paths: settings.locales.map((entry) => entry.path),
      plugins: [requireCompiler(root)],
    });
  }
}

/**
 * Requires the catalog of each build of a locale other than the source locale. Each such build is
 * translated from its catalog, and every message must have a translation, so a missing file fails
 * the build. The file is named as the compiler reads it: `i18n/messages.<locale>.xlf`, relative to
 * the app.
 *
 * @param root The folder of the app.
 * @param settings The i18n settings of the app.
 * @param builds The builds about to be written.
 * @throws If the catalog of a locale other than the source locale is missing.
 */
function requireCatalogs(
  root: string,
  settings: I18nSettings,
  builds: readonly LocaleBuild[],
): void {
  for (const entry of builds) {
    if (entry.locale === settings.sourceLocale) {
      continue;
    }
    const catalog = join("i18n", `messages.${entry.locale}.xlf`);
    if (!existsSync(join(root, catalog))) {
      throw new Error(
        `${catalog} is missing: run tinker extract-i18n to create it, then translate it`,
      );
    }
  }
}

/**
 * Removes the output of each build before it is written. A root build clears `dist` except the
 * folders of the other locales, so building one locale keeps the others' output.
 *
 * @param root The folder of the app.
 * @param settings The i18n settings of the app.
 * @param builds The builds about to be written.
 */
function clearOutputs(root: string, settings: I18nSettings, builds: readonly LocaleBuild[]): void {
  const otherPaths = new Set(
    settings.locales.map((entry) => entry.path)
      .filter((path) => path !== ""),
  );
  for (const entry of builds) {
    const folder = join(root, entry.outDir);
    if (entry.outDir !== "dist") {
      rmSync(folder, { recursive: true, force: true });
      continue;
    }
    const names = existsSync(folder) ? readdirSync(folder) : [];
    for (const name of names.filter((item) => !otherPaths.has(item))) {
      rmSync(join(folder, name), { recursive: true, force: true });
    }
  }
}

/**
 * Serves the built app in `root`'s `dist` folder, as a host would serve it. It keeps running until
 * the process stops. It needs `tinker build` first: without the folder, it refuses. With `ssr`, it
 * runs the app's built server instead, which reads its base from the server build.
 */
export async function previewApp(
  root: string,
  options: AppOptions = {},
): Promise<void> {
  if (options.ssr === true) {
    return previewServer(root, options.port);
  }
  if (!existsSync(join(root, "dist"))) {
    throw new Error(`There is no dist folder in ${root}: run tinker build first`);
  }
  const fallback = localeFallback(root, options.base ?? "/");
  const server = await preview({
    root,
    ...(options.base !== undefined && { base: options.base }),
    build: { outDir: "dist" },
    preview: { ...(options.port !== undefined && { port: options.port }) },
    plugins: fallback === undefined ? [] : [fallback],
  });
  server.printUrls();
}

/**
 * A Vite plugin for `tinker preview` of an app with i18n settings: a path under a locale's path
 * that is not a file is served that locale's page, so the app's own not-found page is shown in
 * that locale. Other paths keep the single-page fallback of the root build. The request's URL is
 * rewritten to the locale's root, so the address in the browser stays as it was.
 *
 * @param root The folder of the app.
 * @param base The folder the app is served under.
 * @returns The plugin, or undefined for an app with no i18n settings.
 */
function localeFallback(root: string, base: string): Plugin | undefined {
  const settings = readI18n(root);
  if (settings === undefined) {
    return undefined;
  }
  const routes = localeBuilds(settings, base)
    .filter((entry) => entry.base !== base);
  return {
    name: "tinker-locale-fallback",
    configurePreviewServer(server) {
      server.middlewares.use((req, _response, next) => {
        const url = req.url!;
        const route = routes.find((entry) =>
          url === entry.base.slice(0, -1) || url.startsWith(entry.base));
        if (route === undefined) {
          next();
          return;
        }
        const path = url.slice(route.base.length - 1);
        if (path.includes(".") || existsSync(join(root, route.outDir, path))) {
          next();
          return;
        }
        req.url = route.base;
        next();
      });
    },
  };
}

/** The environment variable that asks the build to extract (the name the compiler reads). */
const EXTRACT_ENV = "TINKER_I18N_EXTRACT";

/**
 * Extracts the messages of the app in `root` into its source catalog, `i18n/messages.xlf`. It runs
 * one build that writes nothing else: the compiler reads each component's messages as it compiles
 * it, and writes the catalog when the build ends. The app needs i18n settings in its tinker.json,
 * for the source locale.
 *
 * @param root The folder of the app.
 * @param version The XLIFF version of the catalog.
 * @throws If the app has no i18n settings, or the build fails.
 */
export async function extractApp(root: string, version: "1.2" | "2.0"): Promise<void> {
  const settings = readI18n(root);
  if (settings === undefined) {
    throw new Error("extract-i18n needs i18n settings in tinker.json, for the source locale");
  }
  process.env[EXTRACT_ENV] = JSON.stringify({
    version,
    sourceLocale: settings.sourceLocale,
    locales: settings.locales.map((entry) => entry.locale),
  });
  try {
    await build({ root, build: { write: false }, plugins: [requireCompiler(root)] });
  } finally {
    delete process.env[EXTRACT_ENV];
  }
}
