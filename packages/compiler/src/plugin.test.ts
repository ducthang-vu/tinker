import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Part, Translations } from "./i18n/markers.ts";
import { writeXliff } from "./i18n/xliff.ts";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Plugin } from "vite";
import { checkedTemplatesOf, compileComponents, type CheckHost, type CompilerOptions, queriedIn, tinkerCompiler } from "./plugin.ts";
import { map, type Maybe, fail } from "@tinker/functional";
import { spanOfNode } from "@tinker/core/compiler";

const fixture = (name: string) => resolve("packages/compiler/test/fixtures", name);

/** A host that records what it is told, and fails the build like Vite does. */
function recordingHost(files: Record<string, string> = {}) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const host: CheckHost = {
    resolve: async (source) => files[source] ?? null,
    error: (message) => {
      errors.push(message);
      throw new Error(message);
    },
    warn: (message) => {
      warnings.push(message);
    },
  };
  return { host, errors, warnings };
}

/** Runs the plugin's transform as Vite would, with a context that resolves `files`. */
function transform(
  code: string,
  id: string,
  files: Record<string, string> = {},
  options: CompilerOptions = {},
) {
  const plugin = tinkerCompiler(options);
  const hook = plugin.transform as (
    this: unknown,
    code: string,
    id: string,
  ) => Promise<unknown>;
  const context = {
    addWatchFile: vi.fn(),
    resolve: vi.fn(async (source: string) =>
      (files[source] === undefined ? null : { id: files[source] })),
    error: (message: string): never => {
      throw new Error(message);
    },
    warn: vi.fn(),
  };
  return { result: hook.call(context, code, id), context };
}

describe("tinkerCompiler", () => {
  test("is a pre-stage plugin named for the check", () => {
    const plugin = tinkerCompiler() as Plugin & { enforce?: string };
    expect(plugin.name)
      .toBe("tinker:compile-templates");
    expect(plugin.enforce)
      .toBe("pre");
  });

  test("leaves a template that compiles as it is, by default", async () => {
    const { result } = transform(`@Component({ selector: "tk-a", template: "<p>ok</p>" }) class A {}`, "/app/a.ts");
    await expect(result)
      .resolves
      .toBeNull();
  });

  test("with emit, replaces a template that compiles with its compiled expression, and adds the helpers", async () => {
    const { result } = transform(
      `@Component({ selector: "tk-a", template: "<p>ok</p>" }) class A {}`,
      "/app/a.ts",
      {},
      { emit: true },
    );
    const output = (await result) as { code: string; map: unknown };
    expect(output.code)
      .toContain(`import { Some as __tinkerSome, None as __tinkerNone } from "@tinker/functional";`);
    expect(output.code)
      .toContain(`"kind": "element"`);
    expect(output.code)
      .not.toContain(`"<p>ok</p>"`);
    expect(output.map)
      .not.toBeNull();
  });

  test("with emit, reports a template that compiles to a value it cannot write, at its component", async () => {
    const { host, errors } = recordingHost();
    await compileComponents(
      `@Component({ selector: "tk-a", template: "<p>{{ ${"1".padEnd(400, "0")} }}</p>" }) class A {}`,
      "/app/a.ts",
      host,
      { emit: true },
    )
      .catch(() => undefined);
    expect(errors)
      .toEqual([expect.stringContaining("Cannot emit Infinity")]);
  });

  test("registers the template names of a class's inputs right after the class", async () => {
    const { result } = transform(
      `@Component({ selector: "tk-a", template: "<p></p>" }) class A { readonly label = input.optional("", { name: "title" }); }`,
      "/app/a.ts",
    );
    const output = (await result) as { code: string };
    expect(output.code)
      .toContain(`import { registerInputNames as __tinkerRegisterInputs } from "@tinker/core";`);
    expect(output.code)
      .toContain(`__tinkerRegisterInputs(A, {"label":"title"});`);
  });

  test("a class with no named input is not changed for its inputs", async () => {
    const { result } = transform(
      `@Component({ selector: "tk-a", template: "<p></p>" }) class A { readonly a = input(); readonly b = input.optional(1, { adapter: (v: string) => v.length }); }`,
      "/app/a.ts",
    );
    expect(await result)
      .toBeNull();
  });

  test("ignores files that are not TypeScript, that are in node_modules, or with no component", async () => {
    const broken = `@Component({ template: "<p>{{ a + }}</p>" }) class A {}`;
    for (const id of ["/app/style.css", "/app/node_modules/lib/a.ts", "/app/plain.ts"]) {
      const code = id.endsWith("plain.ts") ? "export const x = 1;" : broken;
      await expect(transform(code, id).result)
        .resolves
        .toBeNull();
    }
  });

  test("fails the build with the file, the component and the error", async () => {
    const { result } = transform(`@Component({ selector: "tk-a", template: "<p>{{ a + }}</p>" }) class A {}`, "/app/a.ts");
    await expect(result)
      .rejects
      .toThrow("a.ts: <A>: ");
  });

  test("checks a template with an imported directive, found through resolve", async () => {
    const code = `
      import { Item } from "./item.ts";
      @Component({ selector: "tk-a", template: "<div item>ok</div>", imports: [Item] }) class A {}
    `;
    const { result } = transform(code, "/app/a.tsx", { "./item.ts": fixture("item.ts") });
    await expect(result)
      .resolves
      .toBeNull();
  });

  test("warns, and does not check, when an import cannot be resolved", async () => {
    const code = `
      import { Missing } from "./missing.ts";
      @Component({ template: "<p>{{ a + }}</p>", imports: [Missing] }) class A {}
    `;
    const { result, context } = transform(code, "/app/a.ts");
    await expect(result)
      .resolves
      .toBeNull();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("Missing has no literal selector, or is not found"));
  });
});

describe("compileComponents", () => {
  test("passes a component whose template and directives compile", async () => {
    const { host, errors, warnings } = recordingHost({ "./item.ts": fixture("item.ts") });
    await compileComponents(`
      import { Item } from "./item.ts";
      @Component({ selector: "tk-a", template: "<p item>{{ x() }}</p>", imports: [Item] }) class A { x = () => 1; }
    `, "/app/a.ts", host);
    expect(errors)
      .toEqual([]);
    expect(warnings)
      .toEqual([]);
  });

  test("fails for a template that does not parse", async () => {
    const { host, errors } = recordingHost();
    await expect(compileComponents(`@Component({ template: "<div>" }) class A {}`, "/app/a.ts", host))
      .rejects
      .toThrow();
    expect(errors[0])
      .toBe("a.ts: <A>: 1:1: <div> is never closed");
  });

  test("checks a directive declared in the same file, by its name", async () => {
    const { host, errors } = recordingHost();
    await compileComponents(`
      @Directive({ selector: "[local]" }) class Local {}
      @Component({ template: "<p local>{{ a + }}</p>", imports: [Local] }) class A {}
    `, "/app/a.ts", host)
      .catch(() => undefined);
    expect(errors)
      .toHaveLength(1);
  });

  test("checks a #name=\"exportAs\" against the literal exportAs of an imported directive", async () => {
    const { host, errors } = recordingHost();
    await compileComponents(`
      @Directive({ selector: "[local]", exportAs: "tip" }) class Local {}
      @Component({ template: "<p local #t=\\"tip\\">{{ a + }}</p>", imports: [Local] }) class A {}
    `, "/app/a.ts", host)
      .catch(() => undefined);
    expect(errors)
      .toHaveLength(1);
  });

  test("warns, and does not check, a directive whose exportAs is not a literal", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(`
      @Directive({ selector: "[local]", exportAs: makeName() }) class Local {}
      @Component({ template: "<p local #t=\\"tip\\"></p>", imports: [Local] }) class A {}
    `, "/app/a.ts", host);
    expect(warnings)
      .toHaveLength(1);
  });

  test("passes a component that imports a component, as a child", async () => {
    const { host, errors } = recordingHost({ "./item.ts": fixture("item.ts") });
    await compileComponents(`
      import { Card } from "./item.ts";
      @Component({ template: "<tk-card></tk-card>", imports: [Card] }) class A {}
    `, "/app/a.ts", host);
    expect(errors)
      .toEqual([]);
  });

  test("warns about a component whose template is not a literal, and checks nothing", async () => {
    const { host, errors, warnings } = recordingHost();
    await compileComponents(`@Component({ template: html }) class A {}`, "/app/a.ts", host);
    expect(errors)
      .toEqual([]);
    expect(warnings)
      .toEqual(["a.ts: <A> is not compiled: its template is not a literal"]);
  });

  test("skips a component whose imports are not a list of names, with a warning", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(`@Component({ template: "<p></p>", imports: list }) class A {}`, "/app/a.ts", host);
    expect(warnings)
      .toEqual(["a.ts: <A> is not compiled: its imports are not a list of names"]);
  });

  test("warns when an imported name is not imported or declared here", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(`@Component({ template: "<p></p>", imports: [Nowhere] }) class A {}`, "/app/a.ts", host);
    expect(warnings)
      .toEqual(["a.ts: <A> is not compiled: Nowhere has no literal selector, or is not found"]);
  });

  test("warns when the imported file does not declare the name", async () => {
    const { host, warnings } = recordingHost({ "./item.ts": fixture("item.ts") });
    await compileComponents(`
      import { Nothing } from "./item.ts";
      @Component({ template: "<p></p>", imports: [Nothing] }) class A {}
    `, "/app/a.ts", host);
    expect(warnings)
      .toHaveLength(1);
  });

  test("warns when a directive's selector is not a literal", async () => {
    const { host, warnings } = recordingHost({ "./no-selector.ts": fixture("no-selector.ts") });
    await compileComponents(`
      import { Computed } from "./no-selector.ts";
      @Component({ template: "<p></p>", imports: [Computed] }) class A {}
    `, "/app/a.ts", host);
    expect(warnings)
      .toHaveLength(1);
  });

  test("warns when a local directive has no literal selector", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(`
      @Directive({ selector: sel }) class Local {}
      @Component({ template: "<p></p>", imports: [Local] }) class A {}
    `, "/app/a.ts", host);
    expect(warnings)
      .toHaveLength(1);
  });

  describe("directives re-exported by another file", () => {
    const index = { "./index.ts": fixture("reexports/index.ts") };
    const everything = {
      ...index,
      "./item-impl.ts": fixture("reexports/item-impl.ts"),
      "./more.ts": fixture("reexports/more.ts"),
      "./loop.ts": fixture("reexports/loop.ts"),
    };

    test("reads a directive re-exported under a new name", async () => {
      const { host, warnings } = recordingHost(everything);
      await compileComponents(`
      import { Renamed } from "./index.ts";
      @Component({ template: "<p renamed></p>", imports: [Renamed] }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toEqual([]);
    });

    test("reads a directive re-exported by export *", async () => {
      const { host, warnings } = recordingHost(everything);
      await compileComponents(`
      import { More } from "./index.ts";
      @Component({ template: "<p more></p>", imports: [More] }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toEqual([]);
    });

    test("warns for a name no re-export provides, and stops at a file that re-exports itself", async () => {
      const { host, warnings } = recordingHost(everything);
      await compileComponents(`
      import { Missing } from "./index.ts";
      @Component({ template: "<p></p>", imports: [Missing] }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toEqual(["a.ts: <A> is not compiled: Missing has no literal selector, or is not found"]);
    });

    test("warns when a re-exporting file cannot be found", async () => {
      const { host, warnings } = recordingHost(index);
      await compileComponents(`
      import { More } from "./index.ts";
      @Component({ template: "<p></p>", imports: [More] }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toHaveLength(1);
    });
  });

  test("does not check a directive as a component", async () => {
    const { host, errors } = recordingHost();
    await compileComponents(`@Directive({ selector: "[a]", template: "<p>{{ a + }}</p>" }) class A {}`, "/app/a.ts", host);
    expect(errors)
      .toEqual([]);
  });

  describe("constants", () => {
    test("a template named by a constant of the file is checked, with its place in the file", async () => {
      const { host, errors } = recordingHost();
      await expect(compileComponents(`
      const broken = "<p>{{ a + }}</p>";
      @Component({ template: broken }) class A {}
    `, "/app/a.ts", host))
        .rejects
        .toThrow();
      expect(errors[0])
        .toContain("a.ts: <A>: Missing a name at the end");
    });

    test("a template named by a constant of another file is checked", async () => {
      const { host, errors } = recordingHost({ "./constants.ts": fixture("constants.ts") });
      await expect(compileComponents(`
      import { brokenPage } from "./constants.ts";
      @Component({ template: brokenPage }) class A {}
    `, "/app/a.ts", host))
        .rejects
        .toThrow();
      expect(errors[0])
        .toContain("a.ts: <A>: Missing a name at the end");
    });

    test("a template named by a constant of another file that compiles is accepted", async () => {
      const { host, errors, warnings } = recordingHost({ "./constants.ts": fixture("constants.ts") });
      await compileComponents(`
      import { page } from "./constants.ts";
      @Component({ template: page }) class A {}
    `, "/app/a.ts", host);
      expect(errors)
        .toEqual([]);
      expect(warnings)
        .toEqual([]);
    });

    test("a selector named by a constant of the directive's own file is read", async () => {
      const { host, warnings } = recordingHost({ "./constants.ts": fixture("constants.ts") });
      await compileComponents(`
      import { Marked } from "./constants.ts";
      @Component({ template: "<p marked></p>", imports: [Marked] }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toEqual([]);
    });

    test("a constant that the other file does not declare is warned about, and not checked", async () => {
      const { host, warnings } = recordingHost({ "./constants.ts": fixture("constants.ts") });
      await compileComponents(`
      import { nothere } from "./constants.ts";
      @Component({ template: nothere }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toEqual(["a.ts: <A> is not compiled: its template is not a literal"]);
    });

    test("a constant imported from a file that cannot be found is not read", async () => {
      const { host, warnings } = recordingHost();
      await compileComponents(`
      import { page } from "./missing.ts";
      @Component({ template: page }) class A {}
    `, "/app/a.ts", host);
      expect(warnings)
        .toEqual(["a.ts: <A> is not compiled: its template is not a literal"]);
    });
  });

  describe("chained constants", () => {
    test("a template built from constants of the file is checked", async () => {
      const { host, errors } = recordingHost();
      await expect(compileComponents(`
      const open = "<p>";
      const body = open + "{{ a + }}</p>";
      @Component({ template: body }) class A {}
    `, "/app/a.ts", host))
        .rejects
        .toThrow();
      expect(errors[0])
        .toContain("a.ts: <A>: Missing a name at the end");
    });
  });
});

describe("constants across files", () => {
  test("a constant built from a constant of another file is checked", async () => {
    const { host, errors } = recordingHost({ "./constants.ts": fixture("constants.ts") });
    await expect(compileComponents(`
      import { prefix } from "./constants.ts";
      const body = prefix + "{{ a + }}</p>";
      @Component({ template: body }) class A {}
    `, "/app/a.ts", host))
      .rejects
      .toThrow();
    expect(errors[0])
      .toContain("a.ts: <A>: Missing a name at the end");
  });

  test("a constant built in a file that imports from another is read through both imports", async () => {
    const { host, errors } = recordingHost({ "./chain.ts": fixture("chain.ts"), "./constants.ts": fixture("constants.ts") });
    await expect(compileComponents(`
      import { brokenDeeper } from "./chain.ts";
      @Component({ template: brokenDeeper }) class A {}
    `, "/app/a.ts", host))
      .rejects
      .toThrow();
    expect(errors[0])
      .toContain("a.ts: <A>: Missing a name at the end");
  });

  test("a valid constant built across files compiles, with no warning", async () => {
    const { host, errors, warnings } = recordingHost({ "./chain.ts": fixture("chain.ts"), "./constants.ts": fixture("constants.ts") });
    await compileComponents(`
      import { deeper } from "./chain.ts";
      @Component({ template: deeper }) class A {}
    `, "/app/a.ts", host);
    expect(errors)
      .toEqual([]);
    expect(warnings)
      .toEqual([]);
  });

  test("constants that depend on each other have no text, and are warned about, not followed forever", async () => {
    const { host, warnings } = recordingHost({ "./cycle.ts": fixture("cycle.ts") });
    await compileComponents(`
      import { loop } from "./cycle.ts";
      @Component({ template: loop }) class A {}
    `, "/app/a.ts", host);
    expect(warnings)
      .toEqual(["a.ts: <A> is not compiled: its template is not a literal"]);
  });
});

describe("styleUrls", () => {
  const card = fixture("card-styles.ts");
  const code = `@Component({ selector: "tk-card", template: "<p>a</p>", styleUrls: ["./card.css"] }) class Card {}`;
  const css = JSON.stringify(".card { color: red; }\n");

  test("the build reads the file next to the source into styles, in place of the property", async () => {
    const { host } = recordingHost();
    const replacements = await compileComponents(code, card, host);
    expect(replacements)
      .toHaveLength(1);
    const [replacement] = replacements;
    expect(replacement!.text)
      .toBe(`styles: ${css}`);
    expect(code.slice(replacement!.start, replacement!.end))
      .toBe(`styleUrls: ["./card.css"]`);
  });

  test("the transform gives the file's CSS, and watches the file", async () => {
    const { result, context } = transform(code, card);
    const emitted = await result as { code: string };
    expect(emitted.code)
      .toContain(`styles: ${css}`);
    expect(context.addWatchFile)
      .toHaveBeenCalledWith(fixture("card.css"));
  });

  test("a missing file fails the build, with the name of the file", async () => {
    const { host } = recordingHost();
    await expect(compileComponents(code.replace("./card.css", "./missing.css"), card, host))
      .rejects
      .toThrow(/cannot read styleUrls "\.\/missing\.css"/);
  });

  test("styles and styleUrls together fail the build", async () => {
    const { host } = recordingHost();
    const both = `@Component({ selector: "tk-b", template: "<p>a</p>", styles: "p {}", styleUrls: ["./card.css"] }) class B {}`;
    await expect(compileComponents(both, card, host))
      .rejects
      .toThrow(/either styles or styleUrls, not both/);
  });

  test("a styleUrls that is not a literal is skipped with a warning", async () => {
    const { host, warnings } = recordingHost();
    const computed = `@Component({ selector: "tk-c", template: "<p>a</p>", styleUrls: [pick()] }) class C {}`;
    expect(await compileComponents(computed, card, host))
      .toHaveLength(0);
    expect(warnings.join("\n"))
      .toMatch(/its styleUrls is not a literal/);
  });

  test("the file is watched through the host, when the host can watch", async () => {
    const watch = vi.fn();
    const { host } = recordingHost();
    await compileComponents(code, card, { ...host, watch });
    expect(watch)
      .toHaveBeenCalledWith(fixture("card.css"));
  });
});

describe("styleUrls with several files", () => {
  const card = fixture("card-styles.ts");
  const css = ".card { color: red; }\n";

  test("a list of files is read in order, and joined into one styles", async () => {
    const code = `@Component({ selector: "tk-l", template: "<p>a</p>", styleUrls: ["./card.css", "./base.css"] }) class L {}`;
    const { host } = recordingHost();
    const [replacement] = await compileComponents(code, card, host);
    expect(replacement!.text)
      .toBe(`styles: ${JSON.stringify(`${css}\np { margin: 0; }\n`)}`);
  });

  test("a list with a file that is not a literal is skipped with a warning", async () => {
    const code = `@Component({ selector: "tk-l", template: "<p>a</p>", styleUrls: ["./card.css", pick()] }) class L {}`;
    const { host, warnings } = recordingHost();
    expect(await compileComponents(code, card, host))
      .toHaveLength(0);
    expect(warnings.join("\n"))
      .toMatch(/its styleUrls is not a literal/);
  });

  test("a list with a spread or a hole is skipped with a warning", async () => {
    for (const list of ["[...files]", "[, \"./card.css\"]"]) {
      const code = `@Component({ selector: "tk-l", template: "<p>a</p>", styleUrls: ${list} }) class L {}`;
      const { host, warnings } = recordingHost();
      expect(await compileComponents(code, card, host))
        .toHaveLength(0);
      expect(warnings.join("\n"))
        .toMatch(/its styleUrls is not a literal/);
    }
  });

  test("styleUrls takes a list: a string fails the build", async () => {
    const code = `@Component({ selector: "tk-s", template: "<p>a</p>", styleUrls: "./card.css" }) class S {}`;
    const { host } = recordingHost();
    await expect(compileComponents(code, card, host))
      .rejects
      .toThrow(/styleUrls takes a list of files/);
  });

  test("templateUrl takes one file: a list fails the build", async () => {
    const code = `@Component({ selector: "tk-t", templateUrl: ["./card.html", "./card.html"] }) class T {}`;
    const { host } = recordingHost();
    await expect(compileComponents(code, card, host))
      .rejects
      .toThrow(/templateUrl takes one file, as a string/);
  });
});

describe("templateUrl", () => {
  const card = fixture("card-templates.ts");
  const html = "<p class=\"card\">card</p>\n";
  const code = `@Component({ selector: "tk-card", templateUrl: "./card.html" }) class Card {}`;

  test("the build reads the file into template, in place of the property", async () => {
    const { host } = recordingHost();
    const replacements = await compileComponents(code, card, host);
    expect(replacements)
      .toHaveLength(1);
    const [replacement] = replacements;
    expect(replacement!.text)
      .toBe(`template: ${JSON.stringify(html)}`);
    expect(code.slice(replacement!.start, replacement!.end))
      .toBe(`templateUrl: "./card.html"`);
  });

  test("with emit, the template is the compiled tree of the file", async () => {
    const { host } = recordingHost();
    const [replacement] = await compileComponents(code, card, host, { emit: true });
    expect(replacement!.text)
      .toMatch(/^template: /);
    expect(replacement!.text)
      .not.toBe(`template: ${JSON.stringify(html)}`);
  });

  test("an error in the file is reported as an error of the template", async () => {
    const { host } = recordingHost();
    const broken = code.replace("./card.html", "./card-broken.html");
    await expect(compileComponents(broken, card, host, { emit: true }))
      .rejects
      .toThrow(/of the template/);
  });

  test("a missing file fails the build, with the name of the file", async () => {
    const { host } = recordingHost();
    await expect(compileComponents(code.replace("./card.html", "./missing.html"), card, host))
      .rejects
      .toThrow(/cannot read templateUrl "\.\/missing\.html"/);
  });

  test("template and templateUrl together fail the build", async () => {
    const { host } = recordingHost();
    const both = `@Component({ selector: "tk-b", template: "<p>a</p>", templateUrl: "./card.html" }) class B {}`;
    await expect(compileComponents(both, card, host))
      .rejects
      .toThrow(/either template or templateUrl, not both/);
  });

  test("a templateUrl that is not a literal is skipped with a warning", async () => {
    const { host, warnings } = recordingHost();
    const computed = `@Component({ selector: "tk-c", templateUrl: pick() }) class C {}`;
    expect(await compileComponents(computed, card, host))
      .toHaveLength(0);
    expect(warnings.join("\n"))
      .toMatch(/its templateUrl is not a literal/);
  });

  test("the file is watched through the host, when the host can watch", async () => {
    const watch = vi.fn();
    const { host } = recordingHost();
    await compileComponents(code, card, { ...host, watch });
    expect(watch)
      .toHaveBeenCalledWith(fixture("card.html"));
  });
});

describe("the dev constant", () => {
  const devOf = (options: CompilerOptions, mode: string): string => {
    const hook = tinkerCompiler(options).config as unknown as (
      config: unknown,
      env: { mode: string; command: string },
    ) => { define: Record<string, string> };
    return hook({}, { mode, command: "build" }).define["globalThis.__TINKER_DEV__"]!;
  };

  test("the base constant is Vite's base, or the root", () => {
    const hook = tinkerCompiler().config as unknown as (
      config: { base?: string },
      env: { mode: string; command: string },
    ) => { define: Record<string, string> };
    expect(hook({ base: "/tinker/" }, { mode: "production", command: "build" })
      .define["globalThis.__TINKER_BASE__"])
      .toBe("\"/tinker/\"");
    expect(hook({}, { mode: "production", command: "build" })
      .define["globalThis.__TINKER_BASE__"])
      .toBe("\"/\"");
  });

  test("follows Vite's development mode, unless dev is given", () => {
    expect(devOf({}, "development"))
      .toBe("true");
    expect(devOf({}, "production"))
      .toBe("false");
    expect(devOf({ dev: false }, "development"))
      .toBe("false");
    expect(devOf({ dev: true }, "production"))
      .toBe("true");
  });
});

describe("template functions imported by a component", () => {
  const files = { "./fns.ts": fixture("template-functions.ts") };

  test("two imports with the same template name fail the build", async () => {
    const { result } = transform(
      `import { Format, OtherFormat } from "./fns.ts";
       @Component({ template: "<p>{{ format(1) }}</p>", imports: [Format, OtherFormat] }) class Page {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .rejects
      .toThrow("two imports are template functions named \"format\"");
  });

  test("a member with the name of an imported template function compiles: the import wins", async () => {
    const { result } = transform(
      `import { Shout } from "./fns.ts";
       @Component({ template: "<p>{{ shout() }}</p>", imports: [Shout] }) class Page { shout = () => "x"; }`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("imports with different names compile", async () => {
    const { result } = transform(
      `import { Format } from "./fns.ts";
       @Component({ template: "<p>{{ format(1) }}</p>", imports: [Format] }) class Page {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("a template function whose name is not a literal is skipped with a warning", async () => {
    const code = `import { Dynamic } from "./fns.ts";
       @Component({ template: "<p>{{ dynamic() }}</p>", imports: [Dynamic] }) class Page {}`;
    const { result, context } = transform(code, "/app/page.ts", files);
    await expect(result)
      .resolves
      .toBeNull();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("Dynamic has no literal name"));
  });

  test("an import that cannot be read is skipped with a warning, and the template runs as written", async () => {
    const code = `import { Missing } from "./fns.ts";
       @Component({ template: "<p>{{ missing(1) }}</p>", imports: [Missing] }) class Page {}`;
    const { result, context } = transform(code, "/app/page.ts", files);
    await expect(result)
      .resolves
      .toBeNull();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("is not compiled"));
  });
});

describe("built-in template function names", () => {
  const files = { "./fns.ts": fixture("template-functions.ts") };

  test("a member named $flow fails the build", async () => {
    const { result } = transform(
      `@Component({ template: "<p>{{ $flow(1) }}</p>" }) class Page { $flow(n: number) { return n; } }`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .rejects
      .toThrow("the member \"$flow\" has the name of a built-in template function");
  });

  test("an import named $flow fails the build", async () => {
    const { result } = transform(
      `import { Flowed } from "./fns.ts";
       @Component({ template: "<p>{{ $flow() }}</p>", imports: [Flowed] }) class Page {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .rejects
      .toThrow("has the name of a built-in template function: \"$flow\"");
  });
});

describe("names a template declares may not shadow another", () => {
  test("a @let with the name of a member fails the build", async () => {
    const { result } = transform(
      `@Component({ template: "@let title = 1; <p>{{ title }}</p>" }) class Page { title = "x"; }`,
      "/app/page.ts",
    );
    await expect(result)
      .rejects
      .toThrow(`"title" shadows a member of Page; a template may not declare a name that hides another, so rename it`);
  });

  test("a @let with the name of a built-in fails the build", async () => {
    const { result } = transform(
      `@Component({ template: "@let $flow = 1; <p>{{ $flow }}</p>" }) class Page {}`,
      "/app/page.ts",
    );
    await expect(result)
      .rejects
      .toThrow(`"$flow" shadows a built-in template function`);
  });

  test("a @map item with the name of a @let around it fails the build", async () => {
    const { result } = transform(
      `@Component({ template: "@let row = 1; @map rows(); let row { <p>{{ row }}</p> }" }) class Page { rows = [1]; }`,
      "/app/page.ts",
    );
    await expect(result)
      .rejects
      .toThrow(`"row" shadows a name declared around it`);
  });

  test("a name that does not hide anything builds", async () => {
    const { result } = transform(
      `@Component({ template: "@let total = 1; @map rows(); let row { <p>{{ row }}{{ total }}</p> }" }) class Page { rows = [1]; }`,
      "/app/page.ts",
    );
    await expect(result).resolves.toBeDefined();
  });
});

describe("names a template reads", () => {
  test("a name the component does not have fails the build", async () => {
    const { result } = transform(
      `@Component({ template: "<p>{{ missing }}</p>" }) class Page { title = "x"; }`,
      "/app/page.ts",
    );
    await expect(result)
      .rejects
      .toThrow("the template reads \"missing\", which Page does not have");
  });

  test("a member of the component, and a @let it declares, are names the template may read", async () => {
    const { result } = transform(
      `@Component({ template: "@let total = count;<p>{{ total }}</p>" }) class Page { count = 1; }`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("a class that extends another is not checked: a warning, and its template still compiles", async () => {
    const { result, context } = transform(
      `@Component({ template: "<p>{{ inherited }}</p>" }) class Page extends Base {}`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("names are not checked"));
  });
});

describe("the hot reload code", () => {
  const component = `@Component({ template: "<p>x</p>" }) class Page {}`;

  function run(command: "serve" | "build") {
    const plugin = tinkerCompiler();
    const config = plugin.config as unknown as (c: unknown, env: unknown) => unknown;
    config({}, { command, mode: "development", isSsrBuild: false, isPreview: false });
    const hook = plugin.transform as (this: unknown, code: string, id: string) => Promise<unknown>;
    const context = {
      addWatchFile: () => undefined,
      resolve: async () => null,
      error: (message: string): never => {
        throw new Error(message);
      },
      warn: () => undefined,
    };
    return hook.call(context, component, "/app/page.ts");
  }

  test("is added when Vite serves the app", async () => {
    const result = await run("serve") as { code: string };
    expect(result.code)
      .toContain("__tinkerHot(import.meta.hot");
  });

  test("is not added to a build", async () => {
    const result = await run("build") as { code: string } | null;
    expect(result?.code ?? "")
      .not
      .toContain("__tinkerHot");
  });
});

describe("names are checked where they are read", () => {
  test("a @map item read inside its block passes the build", async () => {
    const { result } = transform(
      `@Component({ template: "@map todos(); let todo { <p>{{ todo }}</p> }" }) class Page { todos() { return []; } }`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("a @map item read outside its block fails the build", async () => {
    const { result } = transform(
      `@Component({ template: "@map todos(); let todo { <p>{{ todo }}</p> }<p>{{ todo }}</p>" }) class Page { todos() { return []; } }`,
      "/app/page.ts",
    );
    await expect(result)
      .rejects
      .toThrow("the template reads \"todo\", which Page does not have");
  });
});

describe("members a component inherits", () => {
  const files = { "./base.ts": fixture("base.ts") };

  test("a name of a base class in the same file is a member of the component", async () => {
    const { result } = transform(
      `class Base { title = "x"; }
       @Component({ template: "<p>{{ title }}</p>" }) class Page extends Base {}`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("a name of a base class imported from another file is a member of the component", async () => {
    const { result } = transform(
      `import { Base } from "./base.ts";
       @Component({ template: "<p>{{ title }}{{ greet() }}</p>" }) class Page extends Base {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("the members of the base classes a base extends are members too", async () => {
    const { result } = transform(
      `import { Middle } from "./base.ts";
       @Component({ template: "<p>{{ greet() }}</p>" }) class Page extends Middle {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .resolves
      .toBeDefined();
  });

  test("a name no class in the chain has fails the build", async () => {
    const { result } = transform(
      `import { Base } from "./base.ts";
       @Component({ template: "<p>{{ nope }}</p>" }) class Page extends Base {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .rejects
      .toThrow("the template reads \"nope\", which Page does not have");
  });

  test("a superclass that is not a plain name is not read: a warning, and the names are not checked", async () => {
    const { result, context } = transform(
      `@Component({ template: "<p>{{ anything }}</p>" }) class Page extends mixin(Base) {}`,
      "/app/page.ts",
      files,
    );
    await expect(result)
      .resolves
      .toBeDefined();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("extends an expression"));
  });

  test("an import from a file that cannot be found is a reason the names are not checked", async () => {
    const { result, context } = transform(
      `import { Base } from "./missing.ts";
       @Component({ template: "<p>{{ anything }}</p>" }) class Page extends Base {}`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("its base class Base is not found"));
  });

  test("base classes that extend each other are a reason the names are not checked", async () => {
    const { result, context } = transform(
      `class A extends B {} class B extends A {}
       @Component({ template: "<p>{{ anything }}</p>" }) class Page extends A {}`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("extends itself through"));
  });

  test("a base class whose own superclass cannot be read is a reason the names are not checked", async () => {
    const { result, context } = transform(
      `class Base extends mixin(Other) {}
       @Component({ template: "<p>{{ anything }}</p>" }) class Page extends Base {}`,
      "/app/page.ts",
    );
    await expect(result)
      .resolves
      .toBeDefined();
    expect(context.warn)
      .toHaveBeenCalledWith(expect.stringContaining("extends an expression"));
  });

  describe("forbidden members", () => {
    test("a template that reads the constructor of a value fails the build", async () => {
      const { result } = transform(
        `@Component({ template: "<p>{{ title.constructor }}</p>" }) class Page { title = "x"; }`,
        "/app/page.ts",
      );
      await expect(result)
        .rejects
        .toThrow("the template reads \"constructor\", which a template may not do");
    });
  });

  describe("unknown tk- elements", () => {
    test("a tk- element that no import matches fails the build, inside a block too", async () => {
      const { result } = transform(
        `@Component({ template: "@if (on) { <tk-card></tk-card> }" }) class Page { on = true; }`,
        "/app/page.ts",
      );
      await expect(result)
        .rejects
        .toThrow("<tk-card> is no component or directive that Page imports");
    });

    test("an imported tk- component, <tk-container> and another custom element pass", async () => {
      const { result } = transform(
        `@Component({ selector: "tk-card", template: "<p></p>" }) class Card {}
         @Component({ imports: [Card], template: "<tk-card></tk-card><tk-container></tk-container><my-widget></my-widget>" }) class Page {}`,
        "/app/page.ts",
      );
      await expect(result)
        .resolves
        .toBeDefined();
    });
  });
});

describe("checkedTemplatesOf", () => {
  const host: CheckHost = {
    resolve: async () => null,
    error: (message) => {
      throw new Error(message);
    },
    warn: () => undefined,
  };

  test("a template that does not compile is not checked, and is left to the build", async () => {
    const code = `@Component({ selector: "tk-a", template: "<p>{{ a( }}</p>" }) export class A {}\n`;
    expect(await checkedTemplatesOf(code, "/app/a.ts", host))
      .toEqual([]);
  });

  test("a component whose template or imports are not literals is not checked", async () => {
    const code = `
const list = [];
@Component({ selector: "tk-a", template: build() }) export class A {}
@Component({ selector: "tk-b", template: "<p>x</p>", imports: list }) export class B {}
`;
    expect(await checkedTemplatesOf(code, "/app/a.ts", host))
      .toEqual([]);
  });

  test("a directive imported with exportAs is passed on to its template", async () => {
    const code = `
@Directive({ selector: "[tkNamed]", exportAs: "named" })
export class Named {}
@Component({ selector: "tk-a", template: '<p>x</p>', imports: [Named] })
export class A {}
`;
    const [checked] = await checkedTemplatesOf(code, "/app/a.ts", host);
    expect(checked?.name)
      .toBe("A");
  });

  test("a directive imported without exportAs is passed on too", async () => {
    const code = `
@Directive({ selector: "[tkPlain]" })
export class Plain {}
@Component({ selector: "tk-a", template: '<p>x</p>', imports: [Plain] })
export class A {}
`;
    const [checked] = await checkedTemplatesOf(code, "/app/a.ts", host);
    expect(checked?.name)
      .toBe("A");
  });

  test("a literal template's places are its line and column in the component's file", async () => {
    const code = `
@Component({
  selector: "tk-a",
  template: \`
    <p>{{ a }}</p>\`,
})
export class A {}
`;
    const [checked] = await checkedTemplatesOf(code, "/app/a.ts", host);
    const [, p] = checked!.nodes;
    expect(checked!.placeOf!(spanOfNode(p!)!))
      .toBe("a.ts:5:5");
  });

  test("a template written with escapes has places in the template itself", async () => {
    const code = `@Component({ selector: "tk-a", template: "<b>x</b>\\n  <p>{{ a }}</p>" })
export class A {}
`;
    const [checked] = await checkedTemplatesOf(code, "/app/a.ts", host);
    const p = checked!.nodes.at(-1)!;
    expect(checked!.placeOf!(spanOfNode(p)!))
      .toBe("line 2, column 3 of the template");
  });
});

describe("queriedIn", () => {
  test("lists the template names queried by a literal, and skips the queries of a class", () => {
    expect(queriedIn("query.optional(\"row\"); query('cell'); query.optional(Child); queryAll(Item);"))
      .toEqual(["row", "cell"]);
  });

  test("is any when a query names its target with a value", () => {
    expect(queriedIn("query.optional(name)"))
      .toBe("any");
  });
});

const placeholder = (expression: string): Part => ({ kind: "placeholder", expression });

describe("i18n markers in compileComponents", () => {
  const translated: Translations = new Map([
    ["x", [{ kind: "text", value: "Bonjour " }, { kind: "placeholder", expression: "name()" }]],
  ]);

  test("a marked template is emitted, with its translation, and its marker gone", async () => {
    const { host, errors, warnings } = recordingHost();
    const replacements = await compileComponents(
      `@Component({ template: '<p i18n="@@x">Hello {{ name() }}</p>' }) class A { name = () => "a"; }`,
      "/app/a.ts",
      host,
      { emit: false, translations: translated },
    );
    expect(errors)
      .toEqual([]);
    expect(warnings)
      .toEqual([]);
    expect(replacements)
      .toHaveLength(1);
    expect(replacements[0]!.text)
      .toContain("Bonjour ");
    expect(replacements[0]!.text).not.toContain("i18n");
    expect(replacements[0]!.text).not.toContain("Hello");
  });

  test("a marked template with no translation fails the build, naming the component and the message", async () => {
    const { host, errors } = recordingHost();
    await expect(compileComponents(
      `@Component({ template: '<p i18n="@@y">Hello</p>' }) class A {}`,
      "/app/a.ts",
      host,
      { emit: false, translations: translated },
    )).rejects.toThrow(`a.ts: <A>: no translation of "y" in this locale`);
    expect(errors)
      .toEqual([`a.ts: <A>: no translation of "y" in this locale`]);
  });

  test("a marked attribute is translated, and its i18n-<name> marker never reaches the compiled template", async () => {
    const { host } = recordingHost();
    const replacements = await compileComponents(
      `@Component({ template: '<img i18n-alt="@@photo" alt="Photo">' }) class A {}`,
      "/app/a.ts",
      host,
      { emit: false, translations: new Map([["photo", [{ kind: "text", value: "Photo du bureau" }]]]) },
    );
    expect(replacements[0]!.text)
      .not.toContain("i18n-alt");
    expect(replacements[0]!.text)
      .toContain("Photo du bureau");
  });

  test("a computed template with an i18n marker fails the build, since its markers cannot be translated", async () => {
    const { host } = recordingHost();
    await expect(compileComponents(
      `@Component({ template: "<p i18n>" + name + "</p>" }) class A { name = "x"; }`,
      "/app/a.ts",
      host,
      { emit: false },
    )).rejects.toThrow("a.ts: <A>: its template is computed, so its i18n markers cannot be read");
  });

  test("a computed template with no i18n marker is skipped with a warning", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(
      `@Component({ template: "<p>" + name + "</p>" }) class A { name = "x"; }`,
      "/app/a.ts",
      host,
      { emit: false },
    );
    expect(warnings)
      .toEqual([`a.ts: <A> is not compiled: its template is not a literal`]);
  });

  test("a computed constant of this file with an i18n marker fails the build", async () => {
    const { host } = recordingHost();
    await expect(compileComponents(
      `const TEMPLATE = "<p i18n>" + name + "</p>"; @Component({ template: TEMPLATE }) class A { name = "x"; }`,
      "/app/a.ts",
      host,
      { emit: false },
    )).rejects.toThrow("its template is computed, so its i18n markers cannot be read");
  });

  test("a component with no template is skipped with a warning, not checked", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(`@Component({ selector: "a-b" }) class A {}`, "/app/a.ts", host, { emit: false });
    expect(warnings)
      .toEqual([`a.ts: <A> is not compiled: its template is not a literal`]);
  });

  test("a constant of another file that cannot be read is skipped, not checked", async () => {
    const { host, warnings } = recordingHost();
    await compileComponents(
      `import { TEMPLATE } from "./shared"; @Component({ template: TEMPLATE }) class A {}`,
      "/app/a.ts",
      host,
      { emit: false },
    );
    expect(warnings)
      .toEqual([`a.ts: <A> is not compiled: its template is not a literal`]);
  });

  test("a marked template with no catalog for the build keeps its source text, without warnings", async () => {
    const { host, warnings } = recordingHost();
    const replacements = await compileComponents(
      `@Component({ template: "<p i18n>Hello</p>" }) class A {}`,
      "/app/a.ts",
      host,
      { emit: false },
    );
    expect(warnings)
      .toEqual([]);
    expect(replacements[0]!.text)
      .toContain("Hello");
  });

  test("a template with no markers is not emitted unless emit is on", async () => {
    const { host } = recordingHost();
    expect(await compileComponents(`@Component({ template: "<p>Hi</p>" }) class A {}`, "/app/a.ts", host))
      .toEqual([]);
  });

  test("a translation with other placeholders fails the build, naming the component", async () => {
    const { host, errors } = recordingHost();
    await expect(compileComponents(
      `@Component({ template: '<p i18n="@@x">Hi</p>' }) class A {}`,
      "/app/a.ts",
      host,
      { emit: false, translations: new Map<string, readonly Part[]>([["x", [placeholder("n")]]]) },
    )).rejects.toThrow();
    expect(errors[0])
      .toBe(
        `a.ts: <A>: The translation of "x" has the placeholders ["n"], but its source has []`,
      );
  });

  test("a marker the compiler cannot read fails the build, naming the component", async () => {
    const { host, errors } = recordingHost();
    await expect(compileComponents(
      `@Component({ template: "<p i18n>Hi <b><i>x</i></b></p>" }) class A {}`,
      "/app/a.ts",
      host,
      { emit: false },
    )).rejects.toThrow();
    expect(errors[0])
      .toBe("a.ts: <A>: <b> is in a message and holds an element: an element in a message holds only text");
  });
});

/** The transform hook, as Vite calls it. */
type TransformHook = (this: unknown, code: string, id: string) => Promise<{ code: string } | null>;

describe("the plugin's build with i18n", () => {
  const COMPONENT = `@Component({ template: '<p i18n="@@greeting">Hello</p>' }) class A {}`;
  let root: string;
  const context = {
    resolve: async () => null,
    error: (message: string): never => {
      throw new Error(message);
    },
    warn: () => undefined,
    addWatchFile: () => undefined,
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tinker-plugin-i18n-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    delete process.env.TINKER_I18N_EXTRACT;
  });

  test("a locale build translates the templates with that locale's catalog", async () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      targetLocale: "fr",
      units: [{
        id: "greeting",
        meaning: "",
        description: "",
        parts: [{ kind: "text", value: "Hello" }],
        target: [{ kind: "text", value: "Bonjour" }],
      }],
    }));
    const plugin = tinkerCompiler();
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(context, { root, define: { __TINKER_LOCALE__: "\"fr\"" } });
    const transform = plugin.transform as unknown as TransformHook;
    const out = await transform.call(context, COMPONENT, "/app/a.ts");
    expect(out?.code)
      .toContain("Bonjour");
    expect(out?.code).not.toContain("i18n");
  });

  test("a locale build compiles a plural of its catalog in that locale", async () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      targetLocale: "fr",
      units: [{
        id: "items",
        meaning: "",
        description: "",
        parts: [{ kind: "text", value: "{count(), plural, one {# item} other {# items}}" }],
        target: [{ kind: "text", value: "{count(), plural, one {# élément} other {# éléments}}" }],
      }],
    }));
    const plugin = tinkerCompiler();
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(context, { root, define: { __TINKER_LOCALE__: "\"fr\"" } });
    const transform = plugin.transform as unknown as TransformHook;
    const out = await transform.call(
      context,
      `@Component({ template: '<p i18n="@@items">{count(), plural, one {# item} other {# items}}</p>' }) class A { count = () => 1 }`,
      "/app/a.ts",
    );
    expect(out?.code)
      .toContain(`"name": "$plural"`);
    expect(out?.code)
      .toContain(`{ "kind": "literal", "value": "fr" }`);
    expect(out?.code)
      .toContain("élément");
  });

  test("a build with no catalog for its locale keeps the source text", async () => {
    const plugin = tinkerCompiler();
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(context, { root, define: { __TINKER_LOCALE__: "\"de\"" } });
    const transform = plugin.transform as unknown as TransformHook;
    const out = await transform.call(context, COMPONENT, "/app/a.ts");
    expect(out?.code)
      .toContain("Hello");
  });

  test("a build that extracts writes the source catalog of the messages it compiled", async () => {
    process.env.TINKER_I18N_EXTRACT = JSON.stringify({ version: "1.2", sourceLocale: "en", locales: ["en"] });
    const plugin = tinkerCompiler();
    const buildStart = plugin.buildStart as unknown as (this: unknown) => void;
    const buildEnd = plugin.buildEnd as unknown as (this: unknown) => void;
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(context, { root, define: {} });
    const transform = plugin.transform as unknown as TransformHook;
    buildStart.call(context);
    await transform.call(context, COMPONENT, "/app/a.ts");
    buildEnd.call(context);
    const catalog = readFileSync(join(root, "i18n", "messages.xlf"), "utf8");
    expect(catalog)
      .toContain("<xliff xmlns=\"urn:oasis:names:tc:xliff:document:1.2\" version=\"1.2\">");
    expect(catalog)
      .toContain("<trans-unit id=\"greeting\">");
    expect(catalog)
      .toContain("<source>Hello</source>");
  });

  test("an extraction updates each locale catalog, and warns of what changed in it", async () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.fr.xlf"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      targetLocale: "fr",
      units: [
        {
          id: "greeting",
          meaning: "",
          description: "",
          parts: [{ kind: "text", value: "Hello" }],
          target: [{ kind: "text", value: "Bonjour" }],
        },
        { id: "old", meaning: "", description: "", parts: [{ kind: "text", value: "Old" }] },
      ],
    }));
    writeFileSync(join(root, "i18n", "messages.de.xlf"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      targetLocale: "de",
      units: [],
    }));
    process.env.TINKER_I18N_EXTRACT = JSON.stringify({ version: "2.0", sourceLocale: "en", locales: ["en", "fr", "de"] });
    const warnings: string[] = [];
    const warning = { ...context, warn: (message: string) => warnings.push(message) };
    const plugin = tinkerCompiler();
    const buildStart = plugin.buildStart as unknown as (this: unknown) => void;
    const buildEnd = plugin.buildEnd as unknown as (this: unknown) => void;
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(warning, { root, define: {} });
    const transform = plugin.transform as unknown as TransformHook;
    buildStart.call(warning);
    await transform.call(warning, COMPONENT, "/app/a.ts");
    buildEnd.call(warning);
    expect(warnings.sort())
      .toEqual([
        "i18n/messages.de.xlf: added without a translation: greeting",
        "i18n/messages.fr.xlf: removed: old",
      ]);
    expect(readFileSync(join(root, "i18n", "messages.fr.xlf"), "utf8"))
      .toContain("Bonjour");
  });

  test("an extraction creates the catalog of a configured locale that has none, with no translation", async () => {
    process.env.TINKER_I18N_EXTRACT = JSON.stringify({ version: "2.0", sourceLocale: "en", locales: ["en", "es"] });
    const warnings: string[] = [];
    const warning = { ...context, warn: (message: string) => warnings.push(message) };
    const plugin = tinkerCompiler();
    const buildStart = plugin.buildStart as unknown as (this: unknown) => void;
    const buildEnd = plugin.buildEnd as unknown as (this: unknown) => void;
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(warning, { root, define: {} });
    const transform = plugin.transform as unknown as TransformHook;
    buildStart.call(warning);
    await transform.call(warning, COMPONENT, "/app/a.ts");
    buildEnd.call(warning);
    expect(warnings)
      .toEqual(["i18n/messages.es.xlf: created, with no translation yet"]);
    const created = readFileSync(join(root, "i18n", "messages.es.xlf"), "utf8");
    expect(created)
      .toContain("trgLang=\"es\"");
    expect(created)
      .not.toContain("<target");
  });

  test("an extraction keeps the catalog of a locale no longer configured, and warns of it", async () => {
    mkdirSync(join(root, "i18n"));
    writeFileSync(join(root, "i18n", "messages.de.xlf"), writeXliff({
      version: "2.0",
      sourceLocale: "en",
      targetLocale: "de",
      units: [],
    }));
    process.env.TINKER_I18N_EXTRACT = JSON.stringify({ version: "2.0", sourceLocale: "en", locales: ["en"] });
    const warnings: string[] = [];
    const warning = { ...context, warn: (message: string) => warnings.push(message) };
    const plugin = tinkerCompiler();
    const buildStart = plugin.buildStart as unknown as (this: unknown) => void;
    const buildEnd = plugin.buildEnd as unknown as (this: unknown) => void;
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    configResolved.call(warning, { root, define: {} });
    const transform = plugin.transform as unknown as TransformHook;
    buildStart.call(warning);
    await transform.call(warning, COMPONENT, "/app/a.ts");
    buildEnd.call(warning);
    expect(warnings)
      .toEqual(["i18n/messages.de.xlf: its locale is not in tinker.json, so it is not built"]);
    expect(existsSync(join(root, "i18n", "messages.de.xlf")))
      .toBe(true);
  });

  test("a build without the extraction variable writes no catalog", async () => {
    const plugin = tinkerCompiler();
    const configResolved = plugin.configResolved as unknown as (config: unknown) => void;
    const buildEnd = plugin.buildEnd as unknown as (this: unknown) => void;
    configResolved.call(context, { root, define: {} });
    (plugin.buildStart as unknown as (this: unknown) => void).call(context);
    buildEnd.call(context);
    expect(existsSync(join(root, "i18n", "messages.xlf")))
      .toBe(false);
  });
});
