import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { messagesOfSource } from "./extract.ts";

/** A resolver that finds no import: for a file with no imports to follow. */
const noImports = { resolve: async () => null };

describe("messagesOfSource", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "tinker-extract-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  test("lists the messages of the literal templates of the components in a file", async () => {
    const messages = await messagesOfSource(`
      @Component({ template: '<button i18n="verb|@@save">Save</button>' }) class A {}
      @Component({ template: '<p i18n>Hello {{ name() }}</p>' }) class B {}
    `, "/app/a.ts", noImports);
    expect(messages.map((message) => message.id))
      .toHaveLength(2);
    expect(messages[0]!.id)
      .toBe("save");
    expect(messages[0]!.meaning)
      .toBe("verb");
  });

  test("a template with no markers, and a file with no components, give no messages", async () => {
    expect(await messagesOfSource(`@Component({ template: '<p>Hi</p>' }) class A {}`, "/app/a.ts", noImports))
      .toEqual([]);
    expect(await messagesOfSource(`export const x = 1;`, "/app/b.ts", noImports))
      .toEqual([]);
  });

  test("a template given by a constant of the same file is read", async () => {
    const messages = await messagesOfSource(`
      const TEMPLATE = '<p i18n>Hi</p>';
      @Component({ template: TEMPLATE }) class A {}
    `, "/app/a.ts", noImports);
    expect(messages)
      .toHaveLength(1);
  });

  test("a template given by a constant of another file is read, through the resolver", async () => {
    writeFileSync(join(folder, "shared.ts"), `export const TEMPLATE = '<p i18n="@@hi">Hi</p>';`);
    const messages = await messagesOfSource(`
      import { TEMPLATE } from "./shared";
      @Component({ template: TEMPLATE }) class A {}
    `, join(folder, "a.ts"), { resolve: async (source) => (source === "./shared" ? join(folder, "shared.ts") : null) });
    expect(messages.map((message) => message.id))
      .toEqual(["hi"]);
  });

  test("a template constant of another file that cannot be resolved has no messages", async () => {
    expect(await messagesOfSource(`
      import { TEMPLATE } from "./missing";
      @Component({ template: TEMPLATE }) class A {}
    `, join(folder, "a.ts"), noImports))
      .toEqual([]);
  });

  test("a template constant of another file that is not a string has no messages", async () => {
    writeFileSync(join(folder, "shared.ts"), `export const TEMPLATE = make();`);
    expect(await messagesOfSource(`
      import { TEMPLATE } from "./shared";
      @Component({ template: TEMPLATE }) class A {}
    `, join(folder, "a.ts"), { resolve: async () => join(folder, "shared.ts") }))
      .toEqual([]);
  });

  test("a directive gives no messages", async () => {
    expect(await messagesOfSource(`@Directive({ selector: "[x]" }) class D {}`, "/app/a.ts", noImports))
      .toEqual([]);
  });

  describe("templateUrl", () => {
    test("the messages of the HTML file next to the source are listed", async () => {
      writeFileSync(join(folder, "a.html"), `<p i18n="@@hi">Hi</p>`);
      const messages = await messagesOfSource(
        `@Component({ templateUrl: "./a.html" }) class A {}`,
        join(folder, "a.ts"),
        noImports,
      );
      expect(messages.map((message) => message.id))
        .toEqual(["hi"]);
    });

    test("a templateUrl list is not read: it is not a template file", async () => {
      expect(await messagesOfSource(
        `@Component({ templateUrl: ["./a.html"] }) class A {}`,
        join(folder, "a.ts"),
        noImports,
      ))
        .toEqual([]);
    });

    test("a templateUrl file that cannot be read is an error naming the component and the file", async () => {
      await expect(messagesOfSource(
        `@Component({ templateUrl: "./missing.html" }) class A {}`,
        join(folder, "a.ts"),
        noImports,
      ))
        .rejects.toThrow("A: cannot read templateUrl \"./missing.html\"");
    });
  });
});
