import { type Either, match } from "@tinker/functional";
import type { Class } from "../../utils/types.ts";
import type { ComponentRef } from "./component-ref.ts";
import type { Engine } from "./engine.ts";
import type { TemplateNode } from "./template/ast.ts";
import { TinkerTemplateParser } from "./template/tinker-parser.ts";
import { type ViewContainerRef, ViewContainerRefFactory } from "./runtime/view-container-ref.ts";
import { Injector } from "../../di/index.ts";
import { DOCUMENT } from "./tokens.ts";
// Helpers for core's own tests. Not part of the public API.

/** The message of a failure, or "no error" for a success: what a test checks against. */
export const messageOf = (result: Either<unknown, Error>): string =>
  match(result, { Left: (error) => error.message, Right: () => "no error" });

/**
 * A container inserting its views just before `anchor`, made by the engine's
 * ViewContainerRefFactory, as a directive's injected container is.
 */
export function containerAt(engine: Engine, anchor: Node): ViewContainerRef {
  return engine.get(ViewContainerRefFactory)
    .create(anchor, engine.get(Injector));
}

/**
 * Create `type` at runtime, in a container on a comment that is in a parent of its own: the
 * component's host is in that parent, which the test can read. Tests that render into an
 * element of their own use `engine.bootstrap(type, host)` instead.
 */
export function renderComponent<T extends object>(
  engine: Engine,
  type: Class<T>,
): Either<ComponentRef<T>, Error> {
  const page = engine.get(DOCUMENT);
  const anchor = page.createComment("");
  page.createElement("div")
    .append(anchor);
  return containerAt(engine, anchor)
    .createComponent(type);
}

/**
 * Wait for the next tick of the app's ticker, so the first render and any pending
 * change detection have run: `await tick()` after `bootstrap` or a write to a signal.
 */
export const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

/** The nodes of a template that must parse: a syntax error is thrown, so a test fails with it. */
export function parseNodes(source: string): readonly TemplateNode[] {
  return match(new TinkerTemplateParser()
    .parse(source), {
    Right: (nodes) => nodes,
    Left: (error) => {
      throw error;
    },
  });
}
