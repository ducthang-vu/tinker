// @vitest-environment node
import type { Plugin } from "vite";
import { describe, expect, test } from "vitest";
import { tinkerConfig } from "./vite.ts";

/** The name of each plugin of a config, as Vite reads it. */
function namesOf(plugins: readonly object[]): string[] {
  return plugins.map((plugin) => (plugin as Plugin).name);
}

describe("tinkerConfig", () => {
  test("gives the compiler, the decorators and the base tag, in that order", () => {
    expect(namesOf(tinkerConfig().plugins))
      .toEqual([
        "tinker:compile-templates",
        "tinker:standard-decorators",
        "tinker:base-tag",
      ]);
  });

  test("emits the trees by default, and keeps the template strings with emit: false", async () => {
    const code = `@Component({ selector: "tk-a", template: "<p>ok</p>" }) class A {}`;
    const transform = (options?: { emit?: boolean }) => {
      const plugin = tinkerConfig(options).plugins[0] as Plugin;
      type Transform = (c: string, id: string) => Promise<{ code: string } | null>;
      const context = {
        error: (message: string) => {
          throw new Error(message);
        },
        warn: () => {},
      };
      return (plugin.transform as unknown as Transform).call(context, code, "/app/a.ts");
    };

    expect(await transform()).not.toBeNull();
    expect((await transform())!.code).not.toContain(`"<p>ok</p>"`);
    expect(await transform({ emit: false }))
      .toBeNull();
  });

  test("gives the workspace aliases, one per exported subpath of each package", () => {
    const aliases = tinkerConfig().aliases;

    expect(aliases)
      .toContainEqual(expect.objectContaining({ replacement: expect.stringContaining("core") }));
  });
});

describe("the base tag", () => {
  /** The base-tag plugin of the config, with its hooks as Vite calls them. */
  function baseTagHooks() {
    const plugin = tinkerConfig().plugins.find((p) => (p as Plugin).name === "tinker:base-tag") as Plugin;
    return {
      configResolved: plugin.configResolved as unknown as (config: { base: string }) => void,
      transformIndexHtml: plugin.transformIndexHtml as unknown as (html: string) => string,
    };
  }

  test("writes the resolved base into the page's <base> element", () => {
    const hooks = baseTagHooks();

    hooks.configResolved({ base: "/tinker/" });

    expect(hooks.transformIndexHtml("<html><head></head></html>"))
      .toBe("<html><head>\n    <base href=\"/tinker/\" /></head></html>");
  });

  test("writes the root base when none is set", () => {
    const hooks = baseTagHooks();

    hooks.configResolved({ base: "/" });

    expect(hooks.transformIndexHtml("<head></head>"))
      .toContain("<base href=\"/\" />");
  });

  test("writes the element into a <head> that has attributes", () => {
    const hooks = baseTagHooks();

    hooks.configResolved({ base: "/tinker/" });

    expect(hooks.transformIndexHtml("<html><HEAD lang=\"en\"></HEAD><header></header></html>"))
      .toBe("<html><HEAD lang=\"en\">\n    <base href=\"/tinker/\" /></HEAD><header></header></html>");
  });

  test("leaves a page with no <head> unchanged", () => {
    const hooks = baseTagHooks();

    hooks.configResolved({ base: "/" });

    expect(hooks.transformIndexHtml("<body></body>"))
      .toBe("<body></body>");
  });
});
