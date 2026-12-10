// Generates the public API reference from TSDoc: one JSON file that the example app renders.
//
// The public API of a package is what its `exports` map names, read from source (the
// `development` condition, or the plain string). For each entry file, every export is
// resolved (re-exports are followed to their declaration) and described: its kind, its
// signatures or type, its TSDoc description and tags, and for a class or interface its
// public members.
//
// Tags:
// - `@deprecated` and `@final` are shown (`final` marks a class that cannot be subclassed).
// - `@privateAPI` and `@internal` hide the item (an export or a member).
// - `@protected` and `@public` are read and not shown as tags.
// - A `private` or `#private` member, and a `protected` one, are not listed: they are not
//   part of the API an app uses.
//
// `npm run docs:api` writes examples/basics/src/api/api-reference.json;
// `--check` fails when the file is out of date (`npm test` runs it), as `repo-map:check` does.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import * as ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_OUTPUT = "examples/basics/src/api/api-reference.json";

// Types are printed in full, with the aliases a reader wrote, not expanded or cut short.
const FORMAT_FLAGS = ts.TypeFormatFlags.NoTruncation
  | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

function compareText(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function toRepoPath(rootDir, fileName) {
  return path.relative(rootDir, fileName)
    .split(path.sep)
    .join("/");
}

/** The entry files of the public API: one per `exports` entry of each package. */
export function publicEntries(rootDir) {
  const packagesDir = path.join(rootDir, "packages");
  return readdirSync(packagesDir)
    .sort(compareText)
    .flatMap((dir) => {
      const manifestPath = path.join(packagesDir, dir, "package.json");
      if (!existsSync(manifestPath)) return [];
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      return Object.entries(manifest.exports ?? {})
        .flatMap(([key, target]) => {
          // The testing subpath is private (@privateAPI), and the hot reload subpath is for the
          // development server only: neither is part of the reference.
          if (key === "./testing" || key === "./hot") return [];
          const source = typeof target === "string" ? target : target.development;
          if (source === undefined) return [];
          const specifier = key === "." ? manifest.name : `${manifest.name}${key.slice(1)}`;
          return [{ specifier, file: path.join(packagesDir, dir, source) }];
        });
    })
    .sort((a, b) => compareText(a.specifier, b.specifier));
}

function readCompilerOptions(rootDir) {
  const { config, error } = ts.readConfigFile(path.join(rootDir, "tsconfig.json"), ts.sys.readFile);
  if (error) {
    throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
  }
  return ts.parseJsonConfigFileContent(config, ts.sys, rootDir).options;
}

/** The text and the tags of a symbol's TSDoc, with `@internal` reported apart. */
function readDoc(symbol, checker) {
  const description = ts.displayPartsToString(symbol.getDocumentationComment(checker))
    .trim();
  const tags = symbol.getJsDocTags(checker);
  const afterDecorators = description === "" && tags.length === 0
    ? docAfterDecorators(symbol.declarations?.[0])
    : undefined;
  return afterDecorators === undefined
    ? docOf(description, tags)
    : docOf(afterDecorators.description, afterDecorators.tags);
}

/**
 * The TSDoc written between a declaration's decorators and the declaration, as the conventions
 * place it (`@Injectable()`, then the comment, then `export class`). TypeScript does not attach
 * that comment to the declaration, so it is read from the source here, in the form `readDoc`
 * takes. Undefined when the declaration has no decorator, or no such comment.
 */
function docAfterDecorators(declaration) {
  if (declaration === undefined || !ts.canHaveDecorators(declaration)) return undefined;
  const last = (ts.getDecorators(declaration) ?? []).at(-1);
  if (last === undefined) return undefined;
  const text = declaration.getSourceFile().text;
  const range = (ts.getLeadingCommentRanges(text, last.end) ?? [])
    .findLast((comment) => text.startsWith("/**", comment.pos));
  if (range === undefined) return undefined;
  const parsed = ts.createSourceFile(
    "doc.ts",
    `${text.slice(range.pos, range.end)}\nclass Doc {}\n`,
    ts.ScriptTarget.Latest,
    true,
  );
  const comment = ts.getJSDocCommentsAndTags(parsed.statements[0])
    .findLast((node) => ts.isJSDoc(node));
  return {
    description: (ts.getTextOfJSDocComment(comment.comment) ?? "").trim(),
    tags: (comment.tags ?? []).map((tag) => ({
      name: tag.tagName.text,
      text: [{ kind: "text", text: tagText(tag) }],
    })),
  };
}

/** The text of a parsed tag, as a symbol's tags give it: a param's or a see's name comes first. */
function tagText(tag) {
  const comment = ts.getTextOfJSDocComment(tag.comment) ?? "";
  const named = ts.isJSDocParameterTag(tag) || ts.isJSDocSeeTag(tag);
  return named && tag.name !== undefined ? `${tag.name.getText()} ${comment}`.trim() : comment;
}

/** The doc of a description and its tags: what `readDoc` reads from a symbol, or a signature. */
function docOf(description, tags) {
  const doc = {
    description,
    params: [],
    examples: [],
    see: [],
    throws: [],
    internal: false,
    privateApi: false,
  };
  for (const tag of tags) {
    const text = ts.displayPartsToString(tag.text ?? [])
      .trim();
    switch (tag.name) {
      case "param":
        doc.params.push(splitParam(text));
        break;
      case "returns":
      case "return":
        doc.returns = text;
        break;
      case "example":
        doc.examples.push(text);
        break;
      case "deprecated":
        doc.deprecated = text;
        break;
      case "final":
        doc.final = true;
        break;
      case "see":
        doc.see.push(text);
        break;
      case "throws":
        doc.throws.push(text);
        break;
      case "internal":
        doc.internal = true;
        break;
      case "privateAPI":
        doc.privateApi = true;
        break;
      default:
        // @protected, @public and any other tag: read, not shown.
        break;
    }
  }
  return doc;
}

function splitParam(text) {
  const [, name, description] = /^(\S*)\s*(?:-\s*)?([\s\S]*)$/.exec(text);
  return { name, text: description.trim() };
}

function toDocFields(doc) {
  const fields = {
    description: doc.description,
    params: doc.params,
    examples: doc.examples,
    see: doc.see,
    throws: doc.throws,
  };
  if (doc.returns !== undefined) fields.returns = doc.returns;
  if (doc.deprecated !== undefined) fields.deprecated = doc.deprecated;
  if (doc.final) fields.final = true;
  return fields;
}

function sourceOf(declaration, rootDir) {
  const sourceFile = declaration.getSourceFile();
  const { line } = sourceFile.getLineAndCharacterOfPosition(declaration.getStart(sourceFile));
  return `${toRepoPath(rootDir, sourceFile.fileName)}:${line + 1}`;
}

/**
 * The overloads of a function or method with more than one signature, each with its own TSDoc:
 * the doc of a symbol would merge them. Undefined for one signature (its doc is the symbol's).
 */
function overloadsOf(type, name, checker, enclosing) {
  const signatures = type.getCallSignatures();
  if (signatures.length < 2) {
    return undefined;
  }
  return signatures.map((signature) => {
    const doc = docOf(
      ts.displayPartsToString(signature.getDocumentationComment(checker))
        .trim(),
      signature.getJsDocTags(),
    );
    return {
      declaration: `${name}${checker.signatureToString(signature, enclosing, FORMAT_FLAGS)}`,
      ...toDocFields(doc),
    };
  });
}

/** The doc of a symbol with overloads: the overloads carry the docs, so the symbol's are empty. */
function withoutOverloadDocs(doc) {
  return {
    ...doc,
    description: "",
    params: [],
    examples: [],
    see: [],
    throws: [],
    returns: undefined,
  };
}

function callSignatures(type, name, checker, enclosing) {
  return type.getCallSignatures()
    .map((signature) => `${name}${checker.signatureToString(signature, enclosing, FORMAT_FLAGS)}`);
}

function kindOf(symbol) {
  const { flags } = symbol;
  if (flags & ts.SymbolFlags.Class) return "class";
  if (flags & ts.SymbolFlags.Interface) return "interface";
  if (flags & ts.SymbolFlags.TypeAlias) return "type";
  if (flags & ts.SymbolFlags.Enum) return "enum";
  if (flags & ts.SymbolFlags.Function) return "function";
  if (flags & ts.SymbolFlags.Variable) {
    const declaration = symbol.declarations?.[0];
    const isConst = declaration !== undefined && ts.isVariableDeclaration(declaration)
      && (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) !== 0;
    return isConst ? "const" : "variable";
  }
  return "other";
}

/**
 * The members a class or interface has: its own, and those it inherits from a base declared in
 * this project's sources. A member of a library (such as Error's message) is not listed.
 */
function projectMembers(properties) {
  return properties.filter((property) => {
    const declaration = property.declarations?.[0];
    return declaration !== undefined && !declaration.getSourceFile().isDeclarationFile;
  });
}

/** Whether the item is left out of the reference: marked @internal or @privateAPI. */
function isHidden(declaration, doc) {
  if (doc.internal || doc.privateApi) return true;
  const modifiers = ts.getCombinedModifierFlags(declaration);
  if (modifiers & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) return true;
  return declaration.name !== undefined && ts.isPrivateIdentifier(declaration.name);
}

function describeMember(property, checker, rootDir, isStatic, inheritedFrom) {
  const declaration = property.declarations?.[0];
  const doc = readDoc(property, checker);
  if (declaration === undefined || isHidden(declaration, doc)) return undefined;
  const type = checker.getTypeOfSymbol(property);
  const isMethod = (property.flags & ts.SymbolFlags.Method) !== 0;
  const overloads = isMethod
    ? overloadsOf(type, property.getName(), checker, declaration)
    : undefined;
  const member = {
    name: property.getName(),
    kind: isMethod ? "method" : "property",
    source: sourceOf(declaration, rootDir),
    ...toDocFields(overloads ? withoutOverloadDocs(doc) : doc),
  };
  if (isStatic) member.static = true;
  if (inheritedFrom !== undefined) member.inheritedFrom = inheritedFrom;
  if (isMethod) {
    member.signatures = callSignatures(type, member.name, checker, declaration);
    if (overloads) member.overloads = overloads;
  } else {
    member.type = checker.typeToString(type, declaration, FORMAT_FLAGS);
  }
  return member;
}

function describeMembers(symbol, checker, rootDir) {
  const instance = checker.getDeclaredTypeOfSymbol(symbol)
    .getProperties();
  // The static side of a class is its constructor's type; `prototype` is not a member.
  const statics = symbol.flags & ts.SymbolFlags.Class
    ? checker.getTypeOfSymbol(symbol)
        .getProperties()
        .filter((property) => property.getName() !== "prototype")
    : [];
  // A member declared by a base (not by this symbol) is shown with the name of that base.
  const from = (property, isStatic) => {
    const owner = property.declarations?.[0].parent;
    return symbol.declarations?.includes(owner) ? undefined : owner?.name?.getText() ?? "";
  };
  return [
    ...projectMembers(instance)
      .map((p) => describeMember(p, checker, rootDir, false, from(p, false))),
    ...projectMembers(statics)
      .map((p) => describeMember(p, checker, rootDir, true, from(p, true))),
  ].filter((member) => member !== undefined);
}

function describeEnumMembers(symbol, checker, rootDir) {
  return [...(symbol.exports?.values() ?? [])]
    .filter((member) => member.flags & ts.SymbolFlags.EnumMember)
    .map((member) => {
      const declaration = member.declarations?.[0];
      const doc = readDoc(member, checker);
      if (declaration === undefined || isHidden(declaration, doc)) return undefined;
      const constant = checker.getConstantValue(declaration);
      const entry = {
        name: member.getName(),
        kind: "property",
        source: sourceOf(declaration, rootDir),
        ...toDocFields(doc),
      };
      if (constant !== undefined) entry.type = JSON.stringify(constant);
      return entry;
    })
    .filter((member) => member !== undefined);
}

function describeExport(exported, checker, rootDir) {
  const symbol = exported.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(exported)
    : exported;
  const declaration = symbol.declarations?.[0];
  const doc = readDoc(symbol, checker);
  if (declaration === undefined || isHidden(declaration, doc)) return undefined;

  const kind = kindOf(symbol);
  const overloads = kind === "function"
    ? overloadsOf(checker.getTypeOfSymbol(symbol), exported.getName(), checker, declaration)
    : undefined;
  const item = {
    name: exported.getName(),
    kind,
    source: sourceOf(declaration, rootDir),
    ...toDocFields(overloads ? withoutOverloadDocs(doc) : doc),
  };

  if (kind === "class" || kind === "function") {
    const type = checker.getTypeOfSymbol(symbol);
    item.signatures = kind === "class"
      ? type.getConstructSignatures()
          .map((signature) => `new ${item.name}${checker.signatureToString(signature, declaration, FORMAT_FLAGS)}`)
      : callSignatures(type, item.name, checker, declaration);
    if (overloads) item.overloads = overloads;
  }
  if (kind === "const" || kind === "variable") {
    item.type = checker.typeToString(checker.getTypeOfSymbol(symbol), declaration, FORMAT_FLAGS);
  }
  if (kind === "type" && ts.isTypeAliasDeclaration(declaration)) {
    item.declaration = declaration.getText();
  }
  if (kind === "class" || kind === "interface") {
    item.members = describeMembers(symbol, checker, rootDir);
  }
  if (kind === "enum") {
    item.members = describeEnumMembers(symbol, checker, rootDir);
  }
  return item;
}

function describeEntry({ specifier, file }, program, checker, rootDir) {
  const sourceFile = program.getSourceFile(file);
  if (sourceFile === undefined) {
    throw new Error(`Cannot read the entry of ${specifier}: ${toRepoPath(rootDir, file)}`);
  }
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
  const exports = moduleSymbol === undefined
    ? []
    : checker.getExportsOfModule(moduleSymbol)
        .flatMap((exported) => {
          const item = describeExport(exported, checker, rootDir);
          return item === undefined ? [] : [item];
        })
        .sort((a, b) => compareText(a.name, b.name));
  return { specifier, source: toRepoPath(rootDir, file), exports };
}

/** The API reference of the repository at `rootDir`: every public entry and its exports. */
export function buildApiReference(rootDir = ROOT) {
  const entries = publicEntries(rootDir);
  const program = ts.createProgram({
    rootNames: entries.map((entry) => entry.file),
    options: readCompilerOptions(rootDir),
  });
  const checker = program.getTypeChecker();
  return {
    entries: entries.map((entry) => describeEntry(entry, program, checker, rootDir)),
  };
}

export function renderApiReference(reference) {
  return `${JSON.stringify(reference, null, 2)}\n`;
}

function parseArgs(argv) {
  const options = { check: false, root: ROOT, output: DEFAULT_OUTPUT };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") {
      options.check = true;
    } else if (arg === "--root") {
      options.root = path.resolve(argv[(index += 1)]);
    } else if (arg === "--out") {
      options.output = argv[(index += 1)];
    } else {
      throw new Error(`Unknown option ${arg}`);
    }
  }
  return options;
}

function runCli(argv) {
  const { check, root, output } = parseArgs(argv);
  const destination = path.resolve(root, output);
  const label = toRepoPath(root, destination);
  const content = renderApiReference(buildApiReference(root));

  if (check) {
    const current = existsSync(destination) ? readFileSync(destination, "utf8") : undefined;
    if (current !== content) {
      process.stderr.write(`${label} is out of date: run npm run docs:api\n`);
      process.exitCode = 1;
    } else {
      process.stdout.write(`${label} is up to date\n`);
    }
    return;
  }

  mkdirSync(path.dirname(destination), { recursive: true });
  writeFileSync(destination, content);
  process.stdout.write(`Wrote ${label}\n`);
}

const scriptPath = process.argv[1] === undefined ? undefined : path.resolve(process.argv[1]);
if (scriptPath === fileURLToPath(import.meta.url)) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
