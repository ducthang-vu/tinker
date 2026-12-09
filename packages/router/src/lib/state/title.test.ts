import { afterEach, expect, test, vi } from "vitest";
import { Title } from "./title.ts";

test("set writes the title of the document", () => {
  new Title()
    .set("Todos");
  expect(document.title)
    .toBe("Todos");
});

test("set does nothing where there is no document, as on a server", () => {
  vi.stubGlobal("document", undefined);
  try {
    expect(() => new Title()
      .set("Todos")).not.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
