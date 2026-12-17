// The public entry point for the view layer. Everything users may import is
// listed here explicitly; element contexts, factories and input bindings
// stay internal.

// Starting an app
export { bootstrap, type AppRef, type BootstrapOptions } from "./bootstrap.ts";
export { renderToString, type RenderResult, type RenderToStringOptions } from "./render-to-string.ts";
export { PendingTasks } from "./pending-tasks.ts";
export { ServerResponse } from "./server-response.ts";
export { TransferState } from "./transfer-state.ts";

// Writing components and directives
export { Component, type ComponentMetadata, Directive, type DirectiveMetadata } from "./internal/authoring/decorators.ts";
export { Effect, type EffectContext, Effects, type EffectFn } from "./internal/authoring/effects.ts";
export { AfterEachRender, AfterNextRender, RenderHooks } from "./internal/authoring/render-hooks.ts";

// Template functions: classes a template calls by name
export { TemplateFunction } from "./internal/authoring/template-function.ts";
export type { TemplateFunctionContract } from "./internal/authoring/template-function.ts";
export { output, type Output, type OutputName, type OutputValue } from "./internal/authoring/output.ts";
export { model, type ModelSignal } from "./internal/authoring/model.ts";
export { queryAll, type QueryOptions } from "./internal/authoring/query.ts";
export { query, QueryMissingError } from "./internal/authoring/query.ts";
export { Outlet } from "./internal/authoring/outlet.ts";
export type { TemplateContext, TemplateRef } from "./internal/runtime/template-ref.ts";
export { input, InputNotBoundError, type InputName, type InputSignal, type InputValue } from "./internal/authoring/input.ts";
export { type InputOptions } from "./internal/authoring/input.ts";
export { booleanAdapter, numberAdapter } from "./internal/authoring/input-adapters.ts";
// The compiler emits a call to this in compiled apps, so it is part of the public API.
export { registerInputNames } from "./internal/authoring/input-names.ts";

// What the engine creates and hands back
export { ComponentRef } from "./internal/component-ref.ts";
export { ViewContainerRef } from "./internal/runtime/view-container-ref.ts";
export { ChangeDetectionLoopError } from "./internal/runtime/change-detection.ts";

// What can be replaced through providers
export {
  DEV_MODE,
  DEV_WARNING,
  DOCUMENT,
  RENDERER,
  TEMPLATE_PARSER,
  TIMER_SCHEDULER,
  WINDOW,
} from "./internal/tokens.ts";
export { ElementRef } from "./internal/runtime/element-ref.ts";
export { Sanitizer, TrustedUrl, TrustedHtml, TrustedStyle } from "./internal/runtime/sanitization.ts";
export { DomRenderer, type Renderer } from "./internal/renderer.ts";
export type { TemplateParser } from "./internal/template/parser.ts";
export type { AttributeNode, ElementNode, TemplateNode, TextNode } from "./internal/template/ast.ts";
export { TemplateSyntaxError, TinkerTemplateParser } from "./internal/template/tinker-parser.ts";
