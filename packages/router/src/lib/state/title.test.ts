import { expect, test } from "vitest";
import { Title } from "./title.ts";

test("set writes the title of the document", () => {
  new Title()
    .set("Todos");
  expect(document.title)
    .toBe("Todos");
});
