import { DOCUMENT, inject, Injector, type Provider, provide, runInInjectionContext } from "@tinker/core";
import { expect, test } from "vitest";
import { Title } from "./title.ts";

/** A Title from an injector that provides `providers` (and no others). */
function titleWith(...providers: Provider[]): Title {
  const { injector } = Injector.create({ providers: [Title, ...providers] });
  return runInInjectionContext(injector, () => inject(Title));
}

test("set writes the title of the document DOCUMENT provides", () => {
  titleWith(provide(DOCUMENT, { useValue: document }))
    .set("Todos");
  expect(document.title)
    .toBe("Todos");
});

test("set does nothing where the app provides no document, as on a server", () => {
  expect(() => titleWith()
    .set("Todos")).not.toThrow();
});
