import { expect, test } from "vitest";
import * as view from "./index.ts";

test("the public API exports exactly these values", () => {
  expect(Object.keys(view)
    .sort())
    .toEqual(
      [
        "Component",
        "DEV_MODE",
        "DEV_WARNING",
        "DOCUMENT",
        "ElementRef",
        "Directive",
        "DomRenderer",
        "bootstrap",
        "InputNotBoundError",
        "booleanAdapter",
        "registerInputNames",
        "numberAdapter",
        "RENDERER",
        "TEMPLATE_PARSER",
        "Sanitizer",
        "TrustedUrl",
        "TrustedHtml",
        "TrustedStyle",
        "TemplateFunction",
        "TemplateSyntaxError",
        "TinkerTemplateParser",
        "ComponentRef",
        "ViewContainerRef",
        "ChangeDetectionLoopError",
        "input",
        "inputOptions",
        "output",
        "queryAll",
        "query",
        "Outlet",
        "QueryMissingError",
        "model",
        "Effects",
        "Effect",
        "RenderHooks",
        "AfterEachRender",
        "AfterNextRender",
        // Private API, marked @privateAPI: for the testing helpers only.
      ].sort(),
    );
});
