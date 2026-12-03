import { expect, test } from "vitest";
import * as api from "./index.ts";

test("exports exactly the public runtime symbols", () => {
  expect(Object.keys(api)
    .sort())
    .toEqual(["FormField", "FormRoot", "NativeField", "disabled", "email", "form", "greaterThan", "isEqual", "markChanged", "markTouched", "maxLength", "minLength", "regex", "required", "reset", "resetState", "resetValues", "smaller", "strictlyGreaterThan", "strictlySmaller", "submit"]);
});
