// A Vite plugin that compiles the templates of an app's components at build time.
// It also reads each component's `styleUrls` (a CSS file) into its `styles`, and its
// `templateUrl` (an HTML file) into its `template`, with or without `emit`: a component
// needs its CSS and template at run time, and a template that is not emitted stays a string.
//
// For each file that declares a component, it reads the component's template and
// the directives its `imports` list gives. It runs compileSource on them: a template
// that does not compile fails the build, with the file, the component and the error.
//
// It also defines the build constants `globalThis.__TINKER_BASE__` (Vite's base, the folder the
// app is served under) and `globalThis.__TINKER_DEV__` (the `dev` option, which
// defaults to Vite's development mode), which core reads into the DEV_MODE token.
//
// By default that is all: the source is unchanged, and the templates stay strings.
// With `emit: true`, a template that compiles is also replaced in the file by the
// expression that rebuilds its compiled tree (emitCompiled), so the component skips
// the parser and the compiler at run time. That costs bundle size (see
// https://github.com/ducthang-vu/tinker/issues/423), so it is for an app that measures a gain.
// The file's helper imports are added at its top, under names that cannot clash with its own.
//
// A component is skipped, with a warning, when something it needs is not written as
// a literal (its template, its `imports` or a directive's selector), or when an
// imported directive cannot be found. Such a component keeps its template string.

import { type Either, isNone, Left, Right, match, map, type Maybe, run, use } from "@tinker/functional";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import type { Class } from "@tinker/core";
import { BUILT_IN_NAMES, type CompiledNode, compileSource, type Span, emitCompiled, forbiddenMembersIn, type ImportedSelector, namesIn, shadowsIn, TemplateCompileError, unknownReads } from "@tinker/core/compiler";
import MagicString from "magic-string";
import type { CheckedDirective, CheckedTemplate } from "./types/template-check.ts";
import { hotCodeFor } from "./hot-code.ts";
import type { Plugin } from "vite";
import {
  createMissingLocaleCatalogs,
  mergeMessages,
  sourceCatalogPath,
  sourceCatalogText,
  translationsIn,
  unconfiguredLocaleCatalogs,
  updateLocaleCatalogs,
} from "./i18n/catalog.ts";
import { messagesOfSource } from "./i18n/extract.ts";
import { type Message, type MarkerResult, processMarkers, type Translations } from "./i18n/markers.ts";
import type { CatalogChange } from "./i18n/catalog.ts";
import type { XliffVersion } from "./i18n/xliff.ts";
import {
  type ClassInfo,
  constantValue,
  type Declaration,
  identifiersIn,
  readSource,
  type SourceInfo,
  type TemplateSource,
  textOf,
  type UrlSource,
} from "./declarations.ts";

/** What the check needs from its caller: resolving an import, and reporting. */
export interface CheckHost {
  /** The file an import of `source` from `importer` is, or null when it is not found. */
  resolve(source: string, importer: string): Promise<string | null>;
  /** Fails the build with `message`. */
  error(message: string): never;
  warn(message: string): void;
  /** Rebuilds the component that reads `file` when `file` changes. Optional: Vite passes it. */
  watch?(file: string): void;
}

/** Text to put in place of a range of the source: a template, now its compiled expression. */
export interface Replacement {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** The names the emitted code uses for the helpers, aliased so they cannot clash with the file. */
const HELPERS = { Some: "__tinkerSome", None: "__tinkerNone", Selector: "__tinkerSelector" };
const HELPER_IMPORTS = [
  `import { Some as ${HELPERS.Some}, None as ${HELPERS.None} } from "@tinker/functional";`,
  `import { Selector as ${HELPERS.Selector} } from "@tinker/core/compiler";`,
  "",
].join("\n");

/** The plugin's options. */
export interface CompilerOptions {
  /** Replace each compiled template with its emitted tree. Off by default. */
  readonly emit?: boolean;
  /**
   * Whether the app runs in development mode (DEV_MODE). Defaults to Vite's development mode:
   * off in a production build.
   */
  readonly dev?: boolean;
}

/** How a compile run behaves: see CompilerOptions. */
export interface CompileMode {
  readonly emit: boolean;
  /**
   * The translations of the build's locale, by message id. Undefined when the build has no locale
   * or no catalog for it: the templates' own text is then used.
   */
  readonly translations?: Translations | undefined;
  /**
   * The build's locale, such as `fr`, which a plural's category is found in. Undefined when the
   * build has no locale: the browser's is then used.
   */
  readonly locale?: string;
}

/** The extraction a build makes, when `tinker extract-i18n` asks for one. */
interface Extraction {
  readonly version: XliffVersion;
  readonly sourceLocale: string;
  /** Every configured locale, the source locale included. */
  readonly locales: readonly string[];
}

/** The environment variable that asks a build to extract its messages: its settings, as JSON. */
const EXTRACT_ENV = "TINKER_I18N_EXTRACT";

/**
 * The extraction the environment asks for, if any.
 *
 * @returns The extraction, or undefined when none is asked for.
 */
function extractionFromEnv(): Extraction | undefined {
  const raw = process.env[EXTRACT_ENV];
  return raw === undefined ? undefined : (JSON.parse(raw) as Extraction);
}

/**
 * The locale a build is made for, from the `__TINKER_LOCALE__` define the CLI sets.
 *
 * @param define The build's define option, as Vite resolves it.
 * @returns The locale, or undefined when the build has none.
 */
function localeOf(define: Record<string, unknown> | undefined): string | undefined {
  const value = define?.__TINKER_LOCALE__;
  return typeof value === "string" ? JSON.parse(value) as string : undefined;
}

/** The plugin: compiles the templates of components in each source file it transforms. */
export function tinkerCompiler(options: CompilerOptions = {}): Plugin {
  let mode: CompileMode = { emit: options.emit ?? false };
  // Vite's dev server (`vite`, not `vite build`): only then the hot reload code is added.
  let serving = false;
  let root = process.cwd();
  let extraction: Extraction | undefined;
  let extracted: Message[] = [];
  return {
    name: "tinker:compile-templates",
    enforce: "pre",
    // The translations of the locale the build is made for, when it has a catalog.
    configResolved(config) {
      root = config.root;
      const locale = localeOf(config.define as Record<string, unknown> | undefined);
      if (locale !== undefined) {
        mode = { ...mode, translations: translationsIn(config.root, locale), locale };
      }
    },
    buildStart() {
      extraction = extractionFromEnv();
      extracted = [];
    },
    // A build that extracts writes the source catalog: every message of the app, once.
    buildEnd() {
      if (extraction === undefined) {
        return;
      }
      const messages = mergeMessages(extracted);
      mkdirSync(join(root, "i18n"), { recursive: true });
      writeFileSync(
        sourceCatalogPath(root),
        sourceCatalogText(messages, extraction.version, extraction.sourceLocale),
      );
      for (const change of updateLocaleCatalogs(root, messages, extraction.locales)) {
        this.warn(`i18n/messages.${change.locale}.xlf: ${describeChange(change)}`);
      }
      const { locales, sourceLocale, version } = extraction;
      const created = createMissingLocaleCatalogs(root, locales, messages, version, sourceLocale);
      for (const locale of created) {
        this.warn(`i18n/messages.${locale}.xlf: created, with no translation yet`);
      }
      for (const locale of unconfiguredLocaleCatalogs(root, locales)) {
        this.warn(`i18n/messages.${locale}.xlf: its locale is not in tinker.json, so it is not built`);
      }
    },
    // Defines the build constants: whether it is a development build, which core reads for
    // DEV_MODE, and the folder the app is served under, which the router checks the page's
    // <base> against.
    config(config, env) {
      serving = env.command === "serve";
      const dev = options.dev ?? env.mode === "development";
      return {
        define: {
          "globalThis.__TINKER_DEV__": JSON.stringify(dev),
          "globalThis.__TINKER_BASE__": JSON.stringify(config.base ?? "/"),
        },
      };
    },
    async transform(code, id) {
      if (!isSourceWithComponents(code, id)) {
        return null;
      }
      const resolve = async (source: string, importer: string) =>
        (await this.resolve(source, importer))?.id ?? null;
      if (extraction !== undefined) {
        extracted.push(...await messagesOfSource(code, id, { resolve }));
      }
      const emitted = await emitFile(code, id, {
        resolve,
        error: (message) => this.error(message),
        warn: (message) => this.warn(message),
        watch: (file) => this.addWatchFile(file),
      }, mode);
      const hot = serving ? hotCodeFor(code, id) : undefined;
      if (hot === undefined) {
        return emitted ?? null;
      }
      // Appended after the module's code, so the lines before it keep their source map.
      return { code: `${emitted?.code ?? code}\n${hot}\n`, map: emitted?.map ?? null };
    },
  };
}

/** A file with its templates replaced, and the source map from the original. */
export interface EmittedFile {
  readonly code: string;
  readonly map: ReturnType<MagicString["generateMap"]>;
}

/**
 * The file `code` with its compiled templates replaced by their trees, and the helper
 * imports added. Undefined when no template is replaced (none compiles, or emit is off).
 */
export async function emitFile(
  code: string,
  filename: string,
  host: CheckHost,
  mode: CompileMode,
): Promise<EmittedFile | undefined> {
  const replacements = await compileComponents(code, filename, host, mode);
  const registrations = registrationsOf(code, filename);
  if (replacements.length === 0 && registrations.length === 0) {
    return undefined;
  }
  const output = new MagicString(code);
  for (const replacement of replacements) {
    output.overwrite(replacement.start, replacement.end, replacement.text);
  }
  for (const registration of registrations) {
    output.appendLeft(registration.start, registration.text);
  }
  if (registrations.length > 0) {
    output.prepend(REGISTER_IMPORT);
  }
  if (replacements.length > 0) {
    output.prepend(HELPER_IMPORTS);
  }
  return {
    code: output.toString(),
    map: output.generateMap({ hires: true, source: filename, includeContent: true }),
  };
}

/** The name the emitted code uses for the input registration, aliased like the other helpers. */
const REGISTER = "__tinkerRegisterInputs";
const REGISTER_IMPORT = `import { registerInputNames as ${REGISTER} } from "@tinker/core";\n`;

/**
 * The registration of each class's input names, placed after the class: the class then knows
 * the names its templates use, without an instance. Given whether or not templates are emitted.
 */
function registrationsOf(code: string, filename: string): Replacement[] {
  return readSource(code, filename).declarations
    .filter(({ inputNames }) => Object.keys(inputNames).length > 0)
    .map((declaration) => ({
      start: declaration.statementEnd,
      end: declaration.statementEnd,
      text: `\n${REGISTER}(${declaration.name}, ${JSON.stringify(declaration.inputNames)});`,
    }));
}

/** Whether `id` is a TypeScript file outside node_modules that mentions a component. */
function isSourceWithComponents(code: string, id: string): boolean {
  return /\.[cm]?tsx?$/.test(id)
    && !id.includes("node_modules")
    && /@(Component|Directive)\b/.test(code);
}

/**
 * Compiles every component declared in `code`. Fails through `host` on the first error,
 * and a warning for a component that cannot be checked. Gives the
 * replacements for the templates to emit: none unless `mode.emit` is set.
 */
export async function compileComponents(
  code: string,
  filename: string,
  host: CheckHost,
  mode: CompileMode = { emit: false },
): Promise<Replacement[]> {
  const source = readSource(code, filename);
  const replacements: Replacement[] = [];
  for (const declaration of source.declarations) {
    if (declaration.kind !== "component") {
      continue;
    }
    const where = `${basename(filename)}: <${declaration.name}>`;
    const style = styleReplacementFor(declaration, filename, host, mode, where);
    if (style !== undefined) {
      replacements.push(style);
    }
    if (declaration.templateUrl !== undefined) {
      const template = await templateUrlReplacementFor(
        declaration,
        declaration.templateUrl,
        source,
        filename,
        host,
        mode,
        where,
      );
      if (template !== undefined) {
        replacements.push(template);
      }
      continue;
    }
    const template = await templateOf(declaration, source, filename, host);
    if (template === undefined) {
      failOnMarkedUnreadTemplate(declaration, source, code, where, host);
      skip(host, where, "its template is not a literal");
      continue;
    }
    const replacement = await replacementFor(declaration, template, source, filename, host, mode);
    if (replacement !== undefined) {
      replacements.push(replacement);
    }
  }
  return replacements;
}

/**
 * The `styles` a component's `styleUrls` gives: the CSS file's text, in place of the property.
 * Undefined when there is no `styleUrls`.
 */
function styleReplacementFor(
  declaration: Declaration,
  filename: string,
  host: CheckHost,
  mode: CompileMode,
  where: string,
): Replacement | undefined {
  const styleUrls = declaration.styleUrls;
  if (styleUrls === undefined) {
    return undefined;
  }
  if (styleUrls.hasInline) {
    host.error(`${where}: give either styles or styleUrls, not both`);
  }
  if (!styleUrls.isList) {
    host.error(`${where}: styleUrls takes a list of files, like ["./a.css"]`);
  }
  if (styleUrls.urls === undefined) {
    skip(host, where, "its styleUrls is not a literal");
    return undefined;
  }
  // The files are joined in the order they are listed, into one `styles`.
  const css = styleUrls.urls
    .map((url) => readUrlFile(url, "styleUrls", filename, host, where))
    .join("\n");
  return { start: styleUrls.start, end: styleUrls.end, text: `styles: ${JSON.stringify(css)}` };
}

/**
 * The `template` a component's `templateUrl` gives, in place of the property: the file's
 * text, or with `emit` its compiled tree. The file is checked as a template is, and its
 * errors are reported against it. Undefined when the file is skipped.
 */
async function templateUrlReplacementFor(
  declaration: Declaration,
  templateUrl: UrlSource,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
  mode: CompileMode,
  where: string,
): Promise<Replacement | undefined> {
  if (templateUrl.hasInline) {
    host.error(`${where}: give either template or templateUrl, not both`);
  }
  if (templateUrl.urls === undefined) {
    skip(host, where, "its templateUrl is not a literal");
    return undefined;
  }
  if (templateUrl.isList) {
    host.error(`${where}: templateUrl takes one file, as a string`);
  }
  // A string names one file, so its list has one item.
  const html = readUrlFile(templateUrl.urls[0]!, "templateUrl", filename, host, where);
  const compiled = await replacementFor(
    declaration,
    { text: html, start: templateUrl.start, end: templateUrl.end },
    source,
    filename,
    host,
    mode,
  );
  return {
    start: templateUrl.start,
    end: templateUrl.end,
    text: `template: ${compiled?.text ?? JSON.stringify(html)}`,
  };
}

/**
 * The text of a file that a property names, read next to the source file, and watched
 * by the host. Fails the build, naming the property and the file, when it cannot be read.
 */
function readUrlFile(
  url: string,
  option: string,
  filename: string,
  host: CheckHost,
  where: string,
): string {
  const path = resolve(dirname(filename), url);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    return host.error(`${where}: cannot read ${option} "${url}": ${(error as Error).message}`);
  }
  host.watch?.(path);
  return text;
}

/**
 * The template of a component: its own literal or constant, or the constant of another
 * file it names. Undefined when none of these gives it.
 */
async function templateOf(
  declaration: Declaration,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<TemplateSource | undefined> {
  if (declaration.template !== undefined) {
    return declaration.template;
  }
  if (declaration.templateRef === undefined) {
    return undefined;
  }
  const ref = declaration.templateRef;
  const text = await constantValue(ref.name, source, filename, host);
  return text === undefined ? undefined : { text, start: ref.start, end: ref.end };
}

/**
 * Fails the build when a template the compiler cannot read may hold i18n markers. Such markers are
 * never translated, so the build cannot ship them. The source checked is the computed expression
 * itself, or the computed constant of this file it names. A constant of another file is not read
 * here, so it is only skipped.
 *
 * @param declaration The component.
 * @param source The file's syntax.
 * @param code The file's source.
 * @param where The component, for the error.
 * @param host The host, for the error.
 * @throws Through the host, when the unreadable template has an i18n marker.
 */
function failOnMarkedUnreadTemplate(
  declaration: Declaration,
  source: SourceInfo,
  code: string,
  where: string,
  host: CheckHost,
): void {
  const span = declaration.computedTemplate ?? computedConstantOf(declaration, source);
  if (span !== undefined && /\bi18n\b/.test(code.slice(span.start, span.end))) {
    host.error(`${where}: its template is computed, so its i18n markers cannot be read: write it as a literal`);
  }
}

/** The place of the computed constant of this file that a component's template names, if any. */
function computedConstantOf(
  declaration: Declaration,
  source: SourceInfo,
): { start: number; end: number } | undefined {
  const name = declaration.templateRef?.name;
  const expression = name === undefined ? undefined : source.expressions.get(name);
  if (expression === undefined) {
    return undefined;
  }
  return { start: expression.start as number, end: expression.end as number };
}

/** A component that cannot be checked: a warning, and it is not compiled: it runs as written. */
function skip(host: CheckHost, where: string, reason: string): void {
  host.warn(`${where} is not compiled: ${reason}`);
}

async function replacementFor(
  declaration: Declaration,
  template: TemplateSource,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
  mode: CompileMode,
): Promise<Replacement | undefined> {
  const where = `${basename(filename)}: <${declaration.name}>`;
  const imports = await importedSelectors(declaration.imports, source, filename, host);
  // A decorated class is always one of the file's classes.
  const own = source.classes.find((cls) => cls.name === declaration.name)!;
  const inherited = await inheritedMembers(
    own,
    source,
    filename,
    host,
    new Set([declaration.name]),
  );
  return match(imports, {
    Left: (reason) => {
      skip(host, where, reason);
      return undefined;
    },
    Right: (read) => {
      checkTemplateFunctions(read.functions, declaration, where, host);
      // Each import gets a placeholder class named as the file names it, so the emitted
      // expression can refer to it by that name.
      const classes = new Map<Class<object>, string>();
      const list: ImportedSelector[] = read.selectors.map((imported) => {
        const type = placeholderFor(imported.name);
        classes.set(type, imported.name);
        return { selector: imported.selector, isComponent: imported.isComponent, type,
          ...(imported.exportAs === undefined ? {} : { exportAs: imported.exportAs }) };
      });
      use(inherited, {
        Left: (reason) => unchecked(host, where, reason),
        Right: () => undefined,
      });
      const allMembers = map(inherited, (members) => [...declaration.members, ...members]);
      const marked = markedTemplate(template.text, mode, where, host);
      return match(compileSource(marked.template, list), {
        Left: (error) => host.error(`${where}: ${describe(error, marked.template)}`),
        Right: (nodes) => {
          for (const name of forbiddenMembersIn(nodes)) {
            host.error(`${where}: the template reads "${name}", which a template may not do`);
          }
          for (const tag of unknownElementsIn(nodes)) {
            host.error(`${where}: <${tag}> is no component or directive that ${declaration.name} imports: add its class to \`imports\`, or rename the element (\`tk-\` names are Tinker's)`);
          }
          use(allMembers, {
            Left: () => undefined,
            Right: (members) =>
              checkNames(nodes, declaration, members, read.functions, where, host),
          });
          // A template with i18n markers is always emitted: its markers are gone from the output
          // only in the emitted tree, so the component never sees them.
          return mode.emit || marked.marked
            ? emitted(template, emitCompiled(nodes, classes, HELPERS), where, host)
            : undefined;
        },
      });
    },
  });
}

/**
 * A template with its i18n markers processed: the markers are removed, and each translated text is
 * replaced by its translation. A message with no translation, in a build that has translations, is
 * an error: the build fails.
 *
 * @param text The template's source.
 * @param mode The build's mode, with its translations.
 * @param where The component, for the messages.
 * @param host The host, for the warnings and the errors.
 * @returns The template, and whether it had markers.
 */
function markedTemplate(
  text: string,
  mode: CompileMode,
  where: string,
  host: CheckHost,
): { readonly template: string; readonly marked: boolean } {
  let result: MarkerResult;
  try {
    result = processMarkers(text, mode.translations, mode.locale);
  } catch (error) {
    host.error(`${where}: ${(error as Error).message}`);
  }
  for (const id of result.missing) {
    host.error(`${where}: no translation of "${id}" in this locale`);
  }
  return { template: result.template, marked: result.messages.length > 0 };
}

/**
 * The names a template reads must be the component's members, names the template declares, its
 * imported template functions, or built-ins. Anything else stops the build: a read the component
 * does not have would only fail at run time.
 */
function checkNames(
  nodes: readonly CompiledNode[],
  declaration: Declaration,
  members: readonly string[],
  functions: readonly ImportedFunction[],
  where: string,
  host: CheckHost,
): void {
  const known = new Set<string>([
    ...members,
    ...functions.map((fn) => fn.templateName),
    ...BUILT_IN_NAMES,
  ]);
  for (const name of unknownReads(nodes, known)) {
    host.error(`${where}: the template reads "${name}", which ${declaration.name} does not have`);
  }
  // A name declared in the template may not hide another name: the build refuses it.
  const hidden = new Map<string, string>([
    ...members.map((member): [string, string] => [member, `a member of ${declaration.name}`]),
    ...functions.map((fn): [string, string] => [fn.templateName, `the template function ${fn.name}`]),
  ]);
  for (const { name, hides } of shadowsIn(nodes as readonly CompiledNode[], hidden)) {
    host.error(`${where}: "${name}" shadows ${hides}; a template may not declare a name that hides another, so rename it`);
  }
}

/**
 * The names of a template's elements that look like Tinker's (`tk-`, but not `<tk-container>`) and
 * that no imported component or directive matches, each once. Such an element would render empty:
 * its component was most likely not imported.
 *
 * @param nodes The compiled nodes, or any tree of values that contains them.
 * @returns The element names.
 */
function unknownElementsIn(nodes: unknown): string[] {
  const found = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (typeof value !== "object" || value === null) {
      return;
    }
    const node = value as Partial<Extract<CompiledNode, { kind: "element" }>>;
    if (node.kind === "element" && node.name!.startsWith("tk-") && !node.container
      && node.directives!.length === 0 && isNone(node.component!)) {
      found.add(node.name!);
    }
    Object.values(node)
      .forEach(walk);
  };
  walk(nodes);
  return [...found];
}

/** A component whose names cannot be checked: a warning. Its template is still compiled. */
function unchecked(host: CheckHost, where: string, reason: string): void {
  host.warn(`${where}: names are not checked: ${reason}`);
}

/** The replacement of the template's text by its compiled expression, or the error stopping it. */
function emitted(
  template: { readonly start: number; readonly end: number },
  result: Either<string, Error>,
  where: string,
  host: CheckHost,
): Replacement | undefined {
  return match(result, {
    Left: (error) => host.error(`${where}: ${error.message}`),
    Right: (text) => ({ start: template.start, end: template.end, text }),
  });
}

/**
 * The message for a compile error. A compile error gets its line and column in the
 * template; a syntax error already has them in its message.
 */
function describe(error: Error, text: string): string {
  if (!(error instanceof TemplateCompileError)) {
    return error.message;
  }
  const before = text.slice(0, error.span.start)
    .split("\n");
  const line = before.length;
  const column = before[before.length - 1]!.length + 1;
  return `${error.message}, at line ${line}, column ${column} of the template`;
}

/**
 * The components of a source file whose templates can be type checked: each with its compiled
 * template and the template functions it imports. A component whose template or imports are not
 * readable is left out (the build warns about it).
 */
export async function checkedTemplatesOf(
  code: string,
  filename: string,
  host: CheckHost,
): Promise<CheckedTemplate[]> {
  const source = readSource(code, filename);
  const checked: CheckedTemplate[] = [];
  for (const declaration of source.declarations) {
    if (declaration.kind !== "component" || declaration.templateUrl !== undefined) {
      continue;
    }
    const template = await templateOf(declaration, source, filename, host);
    const imports = await importedSelectors(declaration.imports, source, filename, host);
    const read = match(imports, { Left: () => undefined, Right: (value) => value });
    if (template === undefined || read === undefined) {
      continue;
    }
    const list: ImportedSelector[] = read.selectors.map((imported) => ({
      selector: imported.selector,
      isComponent: imported.isComponent,
      type: placeholderFor(imported.name),
      ...(imported.exportAs === undefined ? {} : { exportAs: imported.exportAs }),
    }));
    const directives = await checkedDirectivesOf(read.selectors, code, source, filename, host);
    use(compileSource(template.text, list), {
      Left: () => undefined,
      Right: (nodes) => {
        checked.push({
          name: declaration.name,
          file: filename,
          nodes,
          functions: read.functions.map((fn) => ({
            name: fn.templateName,
            className: fn.className,
            file: fn.file,
          })),
          directives,
          queried: queriedIn(code),
          placeOf: placeIn(code, filename, template),
        });
      },
    });
  }
  return checked;
}

/**
 * Where a part of a template was written, for a check file's comments: `page.ts:12:5` in the
 * component's file when the template is a literal there written without escapes (its text is the
 * literal's), and `line 3, column 5 of the template` otherwise.
 *
 * @param code The component file's code.
 * @param filename The component file's path.
 * @param template The template, with where it is in the file.
 * @returns A function from a span of the template to its place.
 */
function placeIn(
  code: string,
  filename: string,
  template: TemplateSource,
): (span: Span) => string {
  const inFile = code.slice(template.start + 1, template.end - 1) === template.text;
  const position = (text: string, offset: number) => {
    const before = text.slice(0, offset)
      .split("\n");
    return { line: before.length, column: before.at(-1)!.length + 1 };
  };
  return (span) => {
    if (inFile) {
      const { line, column } = position(code, template.start + 1 + span.start);
      return `${basename(filename)}:${line}:${column}`;
    }
    const { line, column } = position(template.text, span.start);
    return `line ${line}, column ${column} of the template`;
  };
}

/**
 * The directives and components a component imports that a check file can type: those exported
 * by their file, with their own members and the ones they inherit from base classes it can read.
 * One declared in the component's file and not exported cannot be imported: a warning.
 */
async function checkedDirectivesOf(
  selectors: readonly NamedSelector[],
  code: string,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<CheckedDirective[]> {
  const directives: CheckedDirective[] = [];
  for (const imported of selectors) {
    const found = (await declarationNamed(imported.name, source, filename, host))!;
    const declaration = found.value;
    // One declared in this file is imported from it, so it must be exported.
    const local = found.filename === filename;
    if (local && !new RegExp(`export\\s+(abstract\\s+)?class\\s+${declaration.name}\\b`)
      .test(code)) {
      host.warn(`${declaration.name} is not exported, so references to it and $event on its elements are not type checked`);
      continue;
    }
    const own = found.source.classes.find((cls) => cls.name === declaration.name)!;
    const inherited = await inheritedMembers(
      own,
      found.source,
      found.filename,
      host,
      new Set([declaration.name]),
    );
    // When its base classes cannot be read, only its own members are known: an output it may
    // inherit is not, so `$event` of a name none of them has is untyped.
    const inheritedNames: readonly string[] = match(inherited, {
      Right: (members) => members,
      Left: () => [],
    });
    directives.push({
      name: imported.name,
      className: declaration.name,
      file: found.filename,
      selector: imported.selector,
      ...(imported.exportAs === undefined ? {} : { exportAs: imported.exportAs }),
      members: [...declaration.members, ...inheritedNames],
      allMembers: match(inherited, { Right: () => true, Left: () => false }),
      inputs: declaration.inputs,
      requiredInputs: declaration.requiredInputs,
    });
  }
  return directives;
}

/**
 * The template names `code` queries with `query.optional("name")` or `query("name")`, which its
 * code may render with any context; `"any"` when a query names its target with a value the build
 * cannot read (a class, whose name starts with a capital, is not a template).
 *
 * @param code The source file's code.
 * @returns The names, or `"any"`.
 */
export function queriedIn(code: string): readonly string[] | "any" {
  const names: string[] = [];
  for (const [, argument] of code.matchAll(/\bquery(?:\.optional)?\(\s*([^,)\s]*)/g)) {
    const literal = /^(["'`])([\w$]+)\1$/.exec(argument!);
    if (literal !== null) {
      names.push(literal[2]!);
    } else if (!/^[A-Z]/.test(argument!)) {
      return "any";
    }
  }
  return names;
}

function placeholderFor(name: string): Class<object> {
  return Object.defineProperty(class {}, "name", { value: name }) as Class<object>;
}

/** A directive a component imports, with its name in the importing file. */
interface NamedSelector {
  readonly name: string;
  readonly selector: string;
  readonly isComponent: boolean;
  readonly exportAs?: string | undefined;
}

/** A template function a component imports: the name in the importing file, and the template's. */
export interface ImportedFunction {
  readonly name: string;
  readonly templateName: string;
  /** The class's name, as its file exports it, and the absolute path of that file. */
  readonly className: string;
  readonly file: string;
}

/** The directives and template functions a component imports. */
interface ImportsRead {
  readonly selectors: NamedSelector[];
  readonly functions: ImportedFunction[];
}

/**
 * The directives and template functions a component imports: Right with them, or Left with why
 * they cannot be read.
 */
async function importedSelectors(
  names: readonly string[] | undefined,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<Either<ImportsRead, string>> {
  if (names === undefined) {
    return Left.of("its imports are not a list of names");
  }
  const selectors: NamedSelector[] = [];
  const functions: ImportedFunction[] = [];
  for (const name of names) {
    const found = await declarationNamed(name, source, filename, host);
    if (found?.value.kind === "templateFunction") {
      const templateName = found.value.templateFunctionName;
      if (templateName === undefined) {
        return Left.of(`${name} has no literal name`);
      }
      functions.push({
        name,
        templateName,
        className: found.value.name,
        file: found.filename,
      });
      continue;
    }
    const selector = await selectorOf(name, source, filename, host);
    if (selector === undefined) {
      return Left.of(`${name} has no literal selector, or is not found`);
    }
    selectors.push({ name, ...selector });
  }
  return Right.of({ selectors, functions });
}

/**
 * The build-time checks of a component's template functions: two imports with one template name,
 * and a member or an import with the name of a built-in template function, stop the build. A member
 * named like an imported function is allowed: the imported function wins in the template, and
 * development mode warns about the member at run time.
 */
function checkTemplateFunctions(
  functions: readonly ImportedFunction[],
  declaration: Declaration,
  where: string,
  host: CheckHost,
): void {
  // The built-in names (`$flow`) are reserved: no member or import may take one.
  for (const builtIn of BUILT_IN_NAMES) {
    if (declaration.members.includes(builtIn)) {
      host.error(`${where}: the member "${builtIn}" has the name of a built-in template function`);
    }
  }
  const names = new Set<string>();
  for (const { name, templateName } of functions) {
    if (BUILT_IN_NAMES.includes(templateName)) {
      host.error(`${where}: ${name} has the name of a built-in template function: "${templateName}"`);
    }
    if (names.has(templateName)) {
      host.error(`${where}: two imports are template functions named "${templateName}"`);
    }
    names.add(templateName);
  }
}

/** The selector of the directive `name` as this file sees it: declared here, or imported. */
async function selectorOf(
  name: string,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<Pick<NamedSelector, "selector" | "isComponent"> | undefined> {
  const found = await declarationNamed(name, source, filename, host);
  return found === undefined
    ? undefined
    : selectorInfo(found.value, found.source, found.filename, host);
}

/**
 * The declaration `name` refers to in this file: declared here, or imported and exported by its
 * file.
 */
function declarationNamed(
  name: string,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<Found<Declaration> | undefined> {
  return namedIn(name, source, filename, host, (file, exported) =>
    file.declarations.find((declaration) => declaration.name === exported));
}

/** A value found by its exported name, with the file that declares it. */
interface Found<T> {
  readonly value: T;
  readonly source: SourceInfo;
  readonly filename: string;
}

/**
 * What `name` refers to in a file: `pick` finds it among the file's own declarations, else it is
 * imported, and found in the file that exports it.
 *
 * @param name The name as the file uses it.
 * @param source The file's parsed source.
 * @param filename The file's path.
 * @param host The compiler's host, which resolves imports.
 * @param pick Finds a name among the declarations of one file.
 * @returns What the name refers to, with the file that declares it, or undefined.
 */
async function namedIn<T>(
  name: string,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
  pick: (source: SourceInfo, name: string) => T | undefined,
): Promise<Found<T> | undefined> {
  const local = pick(source, name);
  if (local !== undefined) {
    return { value: local, source, filename };
  }
  const binding = source.imports.find((imported) => imported.local === name);
  if (binding === undefined) {
    return undefined;
  }
  const file = await host.resolve(binding.source, filename);
  return file === null ? undefined : findExported(binding.imported, file, host, new Set(), pick);
}

/**
 * What `file` exports as `exported`, as `pick` finds it in a file: declared there, or re-exported
 * from another file (`export { X } from "..."`, or `export * from "..."`). `seen` stops a cycle of
 * re-exports.
 */
async function findExported<T>(
  exported: string,
  file: string,
  host: CheckHost,
  seen: Set<string>,
  pick: (source: SourceInfo, exported: string) => T | undefined,
): Promise<Found<T> | undefined> {
  const key = `${file}\0${exported}`;
  if (seen.has(key)) {
    return undefined;
  }
  seen.add(key);
  const source = readSource(readFileSync(file, "utf8"), file);
  const value = pick(source, exported);
  if (value !== undefined) {
    return { value, source, filename: file };
  }
  const named = source.reexports.find((reexport) => reexport.local === exported);
  const candidates = named === undefined
    ? source.starExports.map((from) => ({ from, name: exported }))
    : [{ from: named.source, name: named.imported }];
  return firstOf(candidates, async ({ from, name }) => {
    const next = await host.resolve(from, file);
    return next === null ? undefined : findExported(name, next, host, seen, pick);
  });
}

/**
 * The first result that `find` gives, trying the items in order: an item is looked at only when
 * the items before it gave nothing.
 *
 * @param items The items to try, in order.
 * @param find Gives the result for one item, or undefined.
 * @returns The first result that is not undefined, or undefined when none is.
 */
async function firstOf<C, T>(
  items: readonly C[],
  find: (item: C) => Promise<T | undefined>,
): Promise<T | undefined> {
  const [head, ...rest] = items;
  if (head === undefined) {
    return undefined;
  }
  return (await find(head)) ?? firstOf(rest, find);
}

/** The class `name` refers to in this file: declared here, or imported from its exporting file. */
function classNamed(
  name: string,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<Found<ClassInfo> | undefined> {
  return namedIn(name, source, filename, host, (file, exported) =>
    file.classes.find((cls) => cls.name === exported));
}

/**
 * What a component inherits, read from the classes it extends: the members of the base classes,
 * or why they cannot be read.
 */
type InheritedRead = Either<readonly string[], string>;

/**
 * The members a class inherits: those of the class it extends, and of the classes that one
 * extends. A base class the build cannot find, or a superclass that is not a plain name, is a
 * reason it cannot be read, given as a Left.
 *
 * @param cls The class whose inheritance is read.
 * @param source The file that declares the class.
 * @param filename The file's path.
 * @param host The compiler's host, which resolves imports.
 * @param seen The classes already on the chain, which stops an inheritance cycle.
 * @returns The inherited members as a Right, or the reason they cannot be read as a Left.
 */
async function inheritedMembers(
  cls: ClassInfo,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
  seen: ReadonlySet<string>,
): Promise<InheritedRead> {
  if (cls.extendsUnreadable) {
    return Left.of(`${cls.name} extends an expression, not a class`);
  }
  if (cls.superClass === undefined) {
    return Right.of([]);
  }
  const base = await classNamed(cls.superClass, source, filename, host);
  if (base === undefined) {
    return Left.of(`its base class ${cls.superClass} is not found`);
  }
  if (seen.has(base.value.name)) {
    return Left.of(`${cls.name} extends itself through ${cls.superClass}`);
  }
  const beyond = await inheritedMembers(
    base.value,
    base.source,
    base.filename,
    host,
    new Set([...seen, base.value.name]),
  );
  return map(beyond, (members) => [...base.value.members, ...members]);
}

/**
 * The selector of a directive: its literal or constant, or the constant of its own file
 * that it names. `source` and `filename` are the file that declares it.
 */
async function selectorInfo(
  declaration: Declaration,
  source: SourceInfo,
  filename: string,
  host: CheckHost,
): Promise<Pick<NamedSelector, "selector" | "isComponent" | "exportAs"> | undefined> {
  // An exportAs that is not a literal cannot be read here: the template is compiled at run time.
  if (declaration.exportAsIsDynamic) {
    return undefined;
  }
  const selector = declaration.selector
    ?? (declaration.selectorName === undefined
      ? undefined
      : await constantValue(declaration.selectorName, source, filename, host));
  if (selector === undefined) {
    return undefined;
  }
  return { selector, isComponent: declaration.kind === "component", exportAs: declaration.exportAs };
}

/** What changed in a locale catalog, in words: the ids added without a translation and removed. */
function describeChange(change: CatalogChange): string {
  const parts: string[] = [];
  if (change.added.length > 0) {
    parts.push(`added without a translation: ${change.added.join(", ")}`);
  }
  if (change.removed.length > 0) {
    parts.push(`removed: ${change.removed.join(", ")}`);
  }
  return parts.join("; ");
}
