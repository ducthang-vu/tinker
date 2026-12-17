// The template compiler's public API, for build steps: it is exported as
// "@tinker/core/compiler", not from the runtime entry point, so an app that
// only ships compiled output does not bundle it.

export { compileSource, type ImportedSelector } from "../view/compiler/compile-source.ts";
export { emitCompiled } from "../view/compiler/emit.ts";
export { BUILT_IN_NAMES } from "../view/internal/template/built-in-functions.ts";
export { forbiddenMembersIn, namesIn, unknownReads } from "../view/internal/template/template-names.ts";
export { shadowsIn } from "../view/internal/template/template-shadows.ts";
export { Selector } from "../view/internal/template/selector.ts";
export { spanOfNode, type CompiledNode } from "../view/internal/template/compile.ts";
export type { Expression } from "../view/internal/template/expression.ts";
export { TemplateCompileError } from "../view/internal/template/compile-error.ts";
export { TemplateSyntaxError, TinkerTemplateParser } from "../view/internal/template/tinker-parser.ts";
export type { ElementNode, TemplateNode, TextNode, AttributeNode, Span } from "../view/internal/template/ast.ts";
