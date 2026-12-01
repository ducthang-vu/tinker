import { expect, test } from "vitest";
import * as api from "./index.ts";

test("exports exactly the public runtime symbols", () => {
  expect(Object.keys(api)
    .sort())
    .toEqual(["FormField", "NativeField", "disabled", "form", "greaterThan", "isEqual", "markChanged", "markTouched", "required", "smaller", "strictlyGreaterThan", "strictlySmaller"]);
});
