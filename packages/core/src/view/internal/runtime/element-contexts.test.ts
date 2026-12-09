import { describe, expect, test } from "vitest";
import { DomRenderer } from "../renderer.ts";
import { ElementContexts } from "./element-contexts.ts";
import { ComponentView } from "./component-view.ts";
import { None, isNone, getOrElse } from "@tinker/functional";

describe("ElementContexts", () => {
  test("get is None for an element with no context", () => {
    expect(isNone(new ElementContexts()
      .get(document.createElement("div"))))
      .toBe(true);
  });

  test("getOrCreate creates a context once, then returns the same one", () => {
    const contexts = new ElementContexts();
    const element = document.createElement("div");
    const context = contexts.getOrCreate(element);
    expect(context.element)
      .toBe(element);
    expect(contexts.getOrCreate(element))
      .toBe(context);
    expect(getOrElse(contexts.get(element), undefined))
      .toBe(context);
  });

  test("forgetIfEmpty forgets an empty context, and keeps a non-empty one", () => {
    const contexts = new ElementContexts();
    const empty = contexts.getOrCreate(document.createElement("p"));
    const busy = contexts.getOrCreate(document.createElement("tk-x"));
    busy.attachComponent(new ComponentView(busy.element, {}, [], new DomRenderer(document), {}));

    contexts.forgetIfEmpty(empty);
    contexts.forgetIfEmpty(busy);

    expect(isNone(contexts.get(empty.element)))
      .toBe(true);
    expect(getOrElse(contexts.get(busy.element), undefined))
      .toBe(busy);
  });
});
