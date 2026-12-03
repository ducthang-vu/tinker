import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { messagesOfSource } from "./extract.ts";

describe("messagesOfSource", () => {
  test("lists the messages of the literal templates of the components in a file", () => {
    const messages = messagesOfSource(`
      @Component({ template: '<button i18n="verb|@@save">Save</button>' }) class A {}
      @Component({ template: '<p i18n>Hello {{ name() }}</p>' }) class B {}
    `, "/app/a.ts");
    expect(messages.map((message) => message.id))
      .toHaveLength(2);
    expect(messages[0]!.id)
      .toBe("save");
    expect(messages[0]!.meaning)
      .toBe("verb");
  });

  test("a template with no markers, and a file with no components, give no messages", () => {
    expect(messagesOfSource(`@Component({ template: '<p>Hi</p>' }) class A {}`, "/app/a.ts"))
      .toEqual([]);
    expect(messagesOfSource(`export const x = 1;`, "/app/b.ts"))
      .toEqual([]);
  });

  test("a template given by a constant of the same file is read", () => {
    const messages = messagesOfSource(`
      const TEMPLATE = '<p i18n>Hi</p>';
      @Component({ template: TEMPLATE }) class A {}
    `, "/app/a.ts");
    expect(messages)
      .toHaveLength(1);
  });

  test("a directive gives no messages", () => {
    expect(messagesOfSource(`@Directive({ selector: "[x]" }) class D {}`, "/app/a.ts"))
      .toEqual([]);
  });

  describe("templateUrl", () => {
    let folder: string;

    beforeEach(() => {
      folder = mkdtempSync(join(tmpdir(), "tinker-extract-"));
    });

    afterEach(() => {
      rmSync(folder, { recursive: true, force: true });
    });

    test("the messages of the HTML file next to the source are listed", () => {
      writeFileSync(join(folder, "a.html"), `<p i18n="@@hi">Hi</p>`);
      const messages = messagesOfSource(
        `@Component({ templateUrl: "./a.html" }) class A {}`,
        join(folder, "a.ts"),
      );
      expect(messages.map((message) => message.id))
        .toEqual(["hi"]);
    });

    test("a templateUrl list is not read: it is not a template file", () => {
      expect(messagesOfSource(
        `@Component({ templateUrl: ["./a.html"] }) class A {}`,
        join(folder, "a.ts"),
      ))
        .toEqual([]);
    });

    test("a templateUrl file that cannot be read is an error naming the component and the file", () => {
      expect(() => messagesOfSource(
        `@Component({ templateUrl: "./missing.html" }) class A {}`,
        join(folder, "a.ts"),
      ))
        .toThrow("A: cannot read templateUrl \"./missing.html\"");
    });
  });
});
