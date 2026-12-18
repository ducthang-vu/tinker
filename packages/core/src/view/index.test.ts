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
        "WINDOW",
        "ElementRef",
        "Directive",
        "DomRenderer",
        "bootstrap",
        "renderToString",
        "PendingTasks",
        "ServerResponse",
        "TransferState",
        "InputNotBoundError",
        "booleanAdapter",
        "registerInputNames",
        "numberAdapter",
        "RENDERER",
        "TEMPLATE_PARSER",
        "TIMER_SCHEDULER",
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
