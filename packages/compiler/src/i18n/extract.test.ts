import { describe, expect, test } from "vitest";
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

  test("a directive, and a component whose template is a file, give no messages", () => {
    expect(messagesOfSource(`
      @Directive({ selector: "[x]" }) class D {}
      @Component({ templateUrl: "./a.html" }) class A {}
    `, "/app/a.ts"))
      .toEqual([]);
  });
});
