import { describe, expect, test } from "vitest";
import { resolve } from "node:path";
import ts from "typescript";
import { compileSource, type CompiledNode, type ImportedSelector } from "@tinker/core/compiler";
import { valueOrThrow } from "@tinker/functional";
import { checkFileOf, type CheckedTemplate } from "./template-check.ts";

/** The compiled nodes of a template, as the plugin compiles them. */
function nodesOf(template: string): readonly CompiledNode[] {
  return valueOrThrow(compileSource(template, []));
}

const page = (template: string, functions: CheckedTemplate["functions"] = []): CheckedTemplate => ({
  name: "Page",
  file: "/app/page.ts",
  nodes: nodesOf(template),
  functions,
  directives: [],
  queried: [],
});

const outputFile = "/app/page.template-check.ts";

/** A directive of `/app/dirs.ts`, as a check reads it. */
const directive = (
  className: string,
  selector: string,
  members: readonly string[],
  options: {
    exportAs?: string;
    isComponent?: boolean;
    allMembers?: boolean;
    inputs?: Readonly<Record<string, string>>;
    requiredInputs?: readonly string[];
  } = {},
) => ({ className, selector, members, ...options });

/**
 * A page whose template uses `directives`, compiled as the plugin compiles it: each directive is a
 * placeholder class named as the page imports it.
 */
function pageWith(
  template: string,
  directives: readonly ReturnType<typeof directive>[],
): CheckedTemplate {
  const selectors: ImportedSelector[] = directives.map((info) => ({
    selector: info.selector,
    isComponent: info.isComponent ?? false,
    type: Object.defineProperty(class {}, "name", { value: info.className }),
    ...(info.exportAs === undefined ? {} : { exportAs: info.exportAs }),
  }));
  return {
    ...page("<p></p>"),
    nodes: valueOrThrow(compileSource(template, selectors)),
    directives: directives.map((info) => ({
      name: info.className,
      className: info.className,
      file: "/app/dirs.ts",
      selector: info.selector,
      members: info.members,
      allMembers: info.allMembers ?? true,
      inputs: info.inputs ?? {},
      requiredInputs: info.requiredInputs ?? [],
      ...(info.exportAs === undefined ? {} : { exportAs: info.exportAs }),
    })),
  };
}

/** The type a check file declares `name` with: what follows `const name = null as never as`. */
function typeOf(text: string, name: string): string {
  const line = text.split("\n")
    .find((current) => current.trim()
      .startsWith(`const ${name} = null as never as `));
  return line === undefined
    ? ""
    : line.trim()
        .slice(`const ${name} = null as never as `.length, -1);
}

describe("checkFileOf", () => {
  test("checks each component in a function that takes the component as $c, imported from its file", () => {
    const text = checkFileOf([page("<p>{{ title }}</p>")], outputFile);
    expect(text)
      .toContain("import type { Page } from \"./page.ts\";");
    expect(text)
      .toContain("export function check_Page($c: Page): void {");
    expect(text)
      .toContain("void ($c[\"title\"]);");
  });

  test("the component receiver, as a value, is the component the check takes", () => {
    const template: CheckedTemplate = {
      name: "Page",
      file: "/app/page.ts",
      nodes: [{ kind: "text", interpolation: { strings: ["", ""], expressions: [{ kind: "component" }] } }],
      functions: [],
      directives: [],
      queried: [],
    };
    const text = checkFileOf([template], outputFile);
    expect(text)
      .toContain("void ($c);");
  });

  test("a file with no components has no import and no function", () => {
    const text = checkFileOf([], outputFile);
    expect(text)
      .not
      .toContain("import type");
    expect(text)
      .not
      .toContain("export function");
  });

  test("the specifier to a component in another folder goes up through its parents", () => {
    const text = checkFileOf([{ ...page("<p></p>"), file: "/app/other/page.ts" }], "/app/deep/page.template-check.ts");
    expect(text)
      .toContain("import type { Page } from \"../other/page.ts\";");
  });

  test("a component's member is read, and called, through the component", () => {
    const text = checkFileOf([page("<p>{{ count() }}</p>")], outputFile);
    expect(text)
      .toContain("void (($c[\"count\"])());");
  });

  test("a @let is a constant of its block, and a read of it is the constant", () => {
    const text = checkFileOf([page("@let total = count + 1;<p>{{ total }}</p>")], outputFile);
    expect(text)
      .toContain("const total = ($c[\"count\"] + 1);");
    expect(text)
      .toContain("void (total);");
  });

  test("a @map's list must be an array, and its item is typed from the list", () => {
    const text = checkFileOf([page("@map todos(); let todo { <p>{{ todo }}{{ $index }}</p> }")], outputFile);
    expect(text)
      .toContain("const $list = (($c[\"todos\"])()) satisfies readonly unknown[];");
    expect(text)
      .toContain("const todo = null as never as (typeof $list)[number];");
    expect(text)
      .toContain("const $index: number = 0;");
    expect(text)
      .toContain("const $first: boolean = false;");
  });

  test("an object pattern types each name from its field, and an array pattern from its index", () => {
    const text = checkFileOf(
      [page("@map rows(); let { id, tags: [first, ...others] } { <p>{{ id }}{{ first }}{{ others }}</p> }")],
      outputFile,
    );
    const row = "$Keys<$Narrow<(typeof $list)[number], { \"tags\": readonly [unknown, ...unknown[]] }>, \"id\" | \"tags\", never>";
    const tags = `$Narrow<(${row})["tags"], readonly [unknown, ...unknown[]]>`;
    expect(typeOf(text, "id"))
      .toBe(`(${row})["id"]`);
    expect(typeOf(text, "first"))
      .toBe(`(${tags})[0]`);
    expect(typeOf(text, "others"))
      .toBe(`(${tags})[number][]`);
    expect(text)
      .toContain("type $Narrow<S, P> = S extends P ? S : S & P;");
    expect(text)
      .toContain("type $Keys<S, K, A> =");
  });

  test("an array pattern with no rest binds only its items", () => {
    const text = checkFileOf([page("@map pairs(); let [a, b] { <p>{{ a }}{{ b }}</p> }")], outputFile);
    expect(text)
      .toContain("const b = null as never as ($Narrow<(typeof $list)[number], readonly [unknown, unknown]>)[1];");
  });

  test("a name given with as has the type of what it names, and so does the inner pattern's", () => {
    const text = checkFileOf([page("@map rows(); let { id } as row { <p>{{ id }}{{ row }}</p> }")], outputFile);
    expect(typeOf(text, "row"))
      .toBe("$Narrow<(typeof $list)[number], object>");
    expect(typeOf(text, "id"))
      .toBe("($Keys<$Narrow<(typeof $list)[number], object>, \"id\", never>)[\"id\"]");
  });

  test("a regex group is a string or undefined, and a literal field binds nothing", () => {
    const text = checkFileOf(
      [page("@map rows(); let { code: /(?<digits>\\d+)/, kind: \"a\" } { <p>{{ digits }}</p> }")],
      outputFile,
    );
    expect(text)
      .toContain("const digits = null as never as string | undefined;");
    expect(text)
      .not
      .toContain("const kind");
    expect(text)
      .not
      .toContain("@tinker/functional");
  });

  test("some, ok and error read the value of a Some, a Right and a Left, through helpers", () => {
    const text = checkFileOf(
      [page("@map rows(); let { a: some(x), b: ok(y), c: error(z) } { <p>{{ x }}{{ y }}{{ z }}</p> }")],
      outputFile,
    );
    const row = "$Keys<$Narrow<(typeof $list)[number], object>, \"a\" | \"b\" | \"c\", never>";
    expect(typeOf(text, "x"))
      .toBe(`$Some<(${row})["a"]>`);
    expect(typeOf(text, "y"))
      .toBe(`$Ok<(${row})["b"]>`);
    expect(typeOf(text, "z"))
      .toBe(`$Error<(${row})["c"]>`);
    expect(text)
      .toContain("import type { Left as $LeftCase, None as $NoneCase, Right as $RightCase, Some as $SomeCase } from \"@tinker/functional\";");
    expect(text)
      .toContain("type $Some<T> = T extends $SomeCase<infer V> ? V : never;");
  });

  test("a name of an alternative is the union of what each option binds it to", () => {
    const text = checkFileOf(
      [page("@map rows(); let { value: ok(v) | error(v) } { <p>{{ v }}</p> }")],
      outputFile,
    );
    const field = "($Keys<$Narrow<(typeof $list)[number], object>, \"value\", never>)[\"value\"]";
    expect(typeOf(text, "v"))
      .toBe(`($Ok<${field}>) | ($Error<${field}>)`);
  });

  test("a @map's track expression is checked in the row's scope, and its fields on the item", () => {
    const byValue = checkFileOf([page("@map todos(); let todo; track todo.id { <p></p> }")], outputFile);
    expect(byValue)
      .toContain("void ((todo)[\"id\"]);");
    const byFields = checkFileOf([page("@map todos(); let todo; track { id, kind } { <p></p> }")], outputFile);
    expect(byFields)
      .toContain("void (null as never as (typeof $list)[number])[\"id\"];");
    expect(byFields)
      .toContain("void (null as never as (typeof $list)[number])[\"kind\"];");
  });

  test("a template function is called through its class instance, imported from its file", () => {
    const text = checkFileOf(
      [page("<p>{{ format(price()) }}</p>", [{ name: "format", className: "Format", file: "/app/format.ts" }])],
      outputFile,
    );
    expect(text)
      .toContain("import { Format as $cls_0 } from \"./format.ts\";");
    expect(text)
      .toContain("const $fn_format: InstanceType<typeof $cls_0> = null as never;");
    expect(text)
      .toContain("void ($fn_format.call(($c[\"price\"])()));");
  });

  test("two template functions from one class share its import", () => {
    const text = checkFileOf(
      [page("<p>{{ a() }}{{ b() }}</p>", [
        { name: "a", className: "Fns", file: "/app/fns.ts" },
        { name: "b", className: "Fns", file: "/app/fns.ts" },
      ])],
      outputFile,
    );
    expect(text.match(/import \{ Fns as/g))
      .toHaveLength(1);
  });

  test("a template function read on its own is a function value", () => {
    const text = checkFileOf(
      [page("<p>{{ todos().filter(isOpen) }}</p>", [{ name: "isOpen", className: "IsOpen", file: "/app/open.ts" }])],
      outputFile,
    );
    expect(text)
      .toContain("((...args: any[]) => $fn_isOpen.call(...args))");
  });

  test("the built-in $flow is typed loosely", () => {
    const text = checkFileOf([page("<p>{{ $flow(double, add)(1) }}</p>")], outputFile);
    expect(text)
      .toContain("$flow($c[\"double\"], $c[\"add\"])");
    expect(text)
      .not
      .toContain("$c[\"$flow\"]");
  });

  test("a bare flow, without $, is a member of the component", () => {
    const text = checkFileOf([page("<p>{{ flow(1) }}</p>")], outputFile);
    expect(text)
      .toContain("($c[\"flow\"])(1)");
  });

  test("a property of a value (not the component) is read as written, optionally", () => {
    const text = checkFileOf([page("<p>{{ items().length }}{{ items()?.length }}</p>")], outputFile);
    expect(text)
      .toContain("(($c[\"items\"])())[\"length\"]");
    expect(text)
      .toContain("(($c[\"items\"])())?.[\"length\"]");
  });

  test("the operators, literals, objects and arrays are written as JavaScript", () => {
    const text = checkFileOf(
      [page("<p>{{ a ? 1 : 2 }}{{ !a }}{{ -count }}{{ 'x' + 'y' }}{{ [1, 2] }}{{ { k: 'v' } }}{{ undefined }}</p>")],
      outputFile,
    );
    expect(text)
      .toContain("(($c[\"a\"]) ? (1) : (2))");
    expect(text)
      .toContain("void (!($c[\"a\"]));");
    expect(text)
      .toContain("void (-($c[\"count\"]));");
    expect(text)
      .toContain("void ((\"x\" + \"y\"));");
    expect(text)
      .toContain("void ([1, 2]);");
    expect(text)
      .toContain("void (({ \"k\": \"v\" }));");
    expect(text)
      .toContain("void (undefined);");
  });

  test("a reference of an element is visible after it, and its children are in their own block", () => {
    const text = checkFileOf([page("<input #box><p>{{ box }}</p>{{ box }}")], outputFile);
    expect(typeOf(text, "box"))
      .toBe("$Element<\"input\">");
    expect(text)
      .toContain("void (box);");
  });

  test("a template declaration's name is visible, and its let- names are any without a declared context", () => {
    const text = checkFileOf([page("<template #row let-cell><p>{{ cell }}</p></template>{{ row }}")], outputFile);
    expect(text)
      .toContain("const row: any = undefined;");
    expect(typeOf(text, "cell"))
      .toBe("$Declared<typeof Page, \"row\", \"cell\", any>");
  });

  test("a @match checks its subject, and each case's guard and body, and its default", () => {
    const text = checkFileOf([page("@match count { @case 1 when ready { one } @default { other } }")], outputFile);
    expect(text)
      .toContain("const $subject = $c[\"count\"];");
    expect(text)
      .toContain("if ($c[\"ready\"])");
  });

  test("a @case with no when has a body checked, and no guard", () => {
    const text = checkFileOf([page("@match count { @case 1 { one } }")], outputFile);
    expect(text)
      .toContain("const $subject = $c[\"count\"];");
    expect(text)
      .toContain("{");
  });

  test("a @match with no subject, and with no default, checks its cases alone", () => {
    const text = checkFileOf([page("@match { @case _ when ready { one } }")], outputFile);
    expect(text)
      .toContain("if ($c[\"ready\"])");
  });

  test("a when guard narrows the body, as an if does", () => {
    const component = "export class Page { name: string | undefined = undefined; }";
    expect(typeErrorsOf(component, "@match { @case _ when name !== undefined { <p>{{ name.length }}</p> } }"))
      .toEqual([]);
    expect(typeErrorsOf(component, "@match { @case _ { <p>{{ name.length }}</p> } }"))
      .not
      .toEqual([]);
  });

  test("a guarded case with a default is not the default's else, as its guard may fail", () => {
    const text = checkFileOf([page("@match name { @case present when ok { one } @default { other } }")], outputFile);
    expect(text)
      .not
      .toContain("else");
    expect(text)
      .toContain("if ($c[\"ok\"])");
  });

  test("bindings of an element are checked: its attributes, classes, styles and inputs", () => {
    const text = checkFileOf(
      [page("<p [class.done]=\"done\" [style.color]=\"color\" [attr.role]=\"role\"></p>")],
      outputFile,
    );
    expect(text)
      .toContain("void ($c[\"done\"]);");
    expect(text)
      .toContain("void ($c[\"color\"]);");
    expect(text)
      .toContain("void ($c[\"role\"]);");
  });

  test("a reference to an element is typed by its tag, and a handler's $event by its DOM event", () => {
    const text = checkFileOf([page("<input #box (input)=\"go($event, box)\">")], outputFile);
    expect(typeOf(text, "box"))
      .toBe("$Element<\"input\">");
    expect(typeOf(text, "$event"))
      .toBe("$DomEvent<\"input\">");
    expect(text)
      .toContain("void (($c[\"go\"])($event, box));");
    expect(text)
      .toContain("type $Element<N> =");
    expect(text)
      .toContain("type $DomEvent<N> =");
  });

  test("a handler listening to outputs reads them from the directives, the DOM event as the fallback", () => {
    const text = checkFileOf([pageWith(
      "<b pick (picked)=\"go($event)\" (valueChange)=\"go($event)\" (click)=\"go($event)\"></b>",
      [directive("Pick", "[pick]", ["picked", "value", "click"])],
    )], outputFile);
    expect(text)
      .toContain("import { Pick as $cls_0 } from \"./dirs.ts\";");
    expect(text)
      .toContain("const $dir_0 = null as never as InstanceType<typeof $cls_0>;");
    expect(text)
      .toContain("const $output_0 = $emitted($dir_0[\"picked\"]);");
    expect(text)
      .toContain("const $output_0 = $changed($dir_0[\"value\"]);");
    expect(text)
      .toContain("const $output_0 = $emitted($dir_0[\"click\"]);");
    expect(typeOf(text, "$event"))
      .toBe("$Or<typeof $output_0, $DomEvent<\"picked\">>");
    expect(text)
      .toContain("declare function $emitted<V>(output: V): V extends $Output<infer T> ? T : never;");
    expect(text)
      .toContain("declare function $changed<V>(model: V): V extends $ModelSignal<infer T> ? T : never;");
  });

  test("a qualified handler reads only its owner's output, or the DOM event it falls back to", () => {
    const text = checkFileOf([pageWith(
      "<b pick other (pick.picked)=\"go($event)\" (keydown.enter)=\"go($event)\" (pick.gone)=\"go($event)\"></b>",
      [directive("Pick", "[pick]", ["picked"]), directive("Other", "[other]", ["picked"])],
    )], outputFile);
    const events = text.split("\n")
      .filter((line) => line.includes("const $event"))
      .map((line) => line.trim());
    expect(events)
      .toEqual([
        "const $event = null as never as $Or<typeof $output_0, never>;",
        "const $event = null as never as $DomEvent<\"keydown\">;",
        "const $event = null as never as never;",
      ]);
    expect(text)
      .not
      .toContain("$dir_1[\"picked\"]");
  });

  test("a directive whose base classes are not read types its own outputs, and leaves the others any", () => {
    const text = checkFileOf([pageWith(
      "<b pick (picked)=\"go($event)\" (inherited)=\"go($event)\"></b>",
      [directive("Pick", "[pick]", ["picked"], { allMembers: false })],
    )], outputFile);
    const events = text.split("\n")
      .filter((line) => line.includes("const $event"))
      .map((line) => line.trim());
    expect(events)
      .toEqual([
        "const $event = null as never as $Or<typeof $output_0, $DomEvent<\"picked\">>;",
        "const $event: any = undefined;",
      ]);
  });

  test("a reference to the component, or to an exportAs, is its instance", () => {
    const text = checkFileOf([pageWith(
      "<tk-card pick #p=\"picker\" ##card></tk-card>",
      [directive("Pick", "[pick]", [], { exportAs: "picker" }), directive("Card", "tk-card", [], { isComponent: true })],
    )], outputFile);
    expect(typeOf(text, "p"))
      .toBe("typeof $dir_0");
    expect(typeOf(text, "card"))
      .toBe("typeof $dir_1");
  });

  test("a range is a number, an as inside a field narrows as its pattern does, and {} is any object", () => {
    const text = checkFileOf(
      [page("@match value() { @case 0..9 as n { a } @case { tag: \"a\" as t } as all { b } @case {} as o { c }"
        + " @case { v: undefined, k: \"a\" | \"b\" } as u { d } @case falsy as f { e } }")],
      outputFile,
    );
    expect(typeOf(text, "u"))
      .toBe("$Narrow<typeof $subject, { \"v\": undefined; \"k\": \"a\" | \"b\" }>");
    expect(typeOf(text, "f"))
      .toBe("typeof $subject");
    expect(typeOf(text, "n"))
      .toBe("$Narrow<typeof $subject, number>");
    expect(typeOf(text, "all"))
      .toBe("$Narrow<typeof $subject, { \"tag\": \"a\" }>");
    expect(typeOf(text, "o"))
      .toBe("$Narrow<typeof $subject, object>");
  });

  describe("the let- names of a template", () => {
    const outlet = directive("Outlet", "[outlet]", ["outlet", "context"]);
    const declared = "<template #row let-item let-i><p>{{ item }}{{ i }}</p></template>";

    test("are typed from the contexts of the outlets that render it", () => {
      const text = checkFileOf([pageWith(
        `${declared}<tk-container [outlet]="row" [context]="{ item: 1, i: 2 }"></tk-container>`
        + "<tk-container [outlet]=\"row\" [context]=\"pair\"></tk-container>",
        [outlet],
      )], outputFile);
      expect(text)
        .toContain("var $context_0 = ({ \"item\": 1, \"i\": 2 });");
      expect(text)
        .toContain("var $context_1 = $c[\"pair\"];");
      expect(typeOf(text, "item"))
        .toBe("$Declared<typeof Page, \"row\", \"item\", (typeof $context_0)[\"item\"] | (typeof $context_1)[\"item\"]>");
    });

    test("are typed from the static member of the owner named after the template, and its contexts are checked against it", () => {
      const text = checkFileOf([pageWith(
        `${declared}<tk-container [outlet]="row" [context]="{ item: 1, i: 2 }"></tk-container>`,
        [outlet],
      )], outputFile);
      expect(typeOf(text, "item"))
        .toBe("$Declared<typeof Page, \"row\", \"item\", (typeof $context_0)[\"item\"]>");
      expect(text)
        .toContain("void (({ \"item\": 1, \"i\": 2 }) satisfies $Context<typeof Page, \"row\">);");
      expect(text)
        .toContain("type $Context<C, K> = K extends keyof C ? C[K] : any;");
    });

    test("a context is checked against nothing unless its element's outlet names a template of the component", () => {
      const text = checkFileOf([pageWith(
        "<p [context]=\"{ a: 1 }\"></p><tk-container [outlet]=\"pick(1)\" [context]=\"{}\"></tk-container>",
        [outlet],
      )], outputFile);
      expect(text)
        .not.toContain("satisfies $Context");
    });

    test("an outlet with no context gives an empty one", () => {
      const text = checkFileOf([pageWith(`${declared}<tk-container [outlet]="row"></tk-container>`, [outlet])], outputFile);
      expect(text)
        .toContain("var $context_0 = {};");
    });

    test("are any when the template is read elsewhere, queried, rendered in itself, or not rendered", () => {
      const untyped = (template: string, queried: CheckedTemplate["queried"] = []) => {
        const text = checkFileOf([{ ...pageWith(template, [outlet]), queried }], outputFile);
        return typeOf(text, "item") === "$Declared<typeof Page, \"row\", \"item\", any>"
          && !text.includes("$context_");
      };
      const rendered = `${declared}<tk-container [outlet]="row"></tk-container>`;
      expect(untyped(`${rendered}{{ row }}`))
        .toBe(true);
      expect(untyped(rendered, ["row"]))
        .toBe(true);
      expect(untyped(rendered, "any"))
        .toBe(true);
      expect(untyped("<template #row let-item><tk-container [outlet]=\"row\"></tk-container></template>"))
        .toBe(true);
      expect(untyped(declared))
        .toBe(true);
    });
  });

  test("a binding of a DOM property is checked against the property, one of an input against the input", () => {
    const text = checkFileOf([pageWith(
      "<input [value]=\"name\"><b pick [label]=\"1\" [title]=\"2\" [alias]=\"3\" (x)=\"go()\"></b>",
      [directive("Pick", "[pick]", ["label"], { inputs: { alias: "alias" } })],
    )], outputFile);
    expect(text)
      .toContain("const $property: $OrAny<$Property<\"input\", \"value\", any>> | $Trusted = $c[\"name\"];");
    expect(text)
      .toContain("const $name: $Known<$Property<\"input\", \"value\", any>, \"value\", \"input\"> = \"value\";");
    expect(text)
      .toContain("const $property: $OrAny<$Property<\"b\", \"title\", any>> | $Trusted = 2;");
    expect(text)
      .toContain("void (1);");
    expect(text)
      .toContain("const $input: $InputValue<(typeof $dir_0)[\"alias\"]> = 3;");
    expect(text)
      .toContain("type $Trusted = $TrustedHtml | $TrustedStyle | $TrustedUrl;");
  });

  test("a property binding is not checked when a directive on the element may have the input", () => {
    const text = checkFileOf([pageWith(
      "<b pick [title]=\"2\"></b><i pick [pick.title]=\"3\"></i>",
      [directive("Pick", "[pick]", [], { allMembers: false })],
    )], outputFile);
    expect(text)
      .not
      .toContain("$Property<");
  });

  test("an input binding that names its directive is checked against that directive's input", () => {
    const text = checkFileOf([pageWith(
      "<i pick [pick.alias]=\"3\"></i>",
      [directive("Pick", "[pick]", [], { inputs: { alias: "alias" } })],
    )], outputFile);
    expect(text)
      .toContain("const $input: $InputValue<(typeof $dir_0)[\"alias\"]> = 3;");
  });

  test("an input binding is not checked when a directive on its element is not typed", () => {
    const template = pageWith(
      "<b pick [alias]=\"3\"></b>",
      [directive("Pick", "[pick]", [], { inputs: { alias: "alias" } })],
    );
    const text = checkFileOf([{ ...template, directives: [] }], outputFile);
    expect(text)
      .toContain("void (3);");
    expect(text)
      .not
      .toContain("$InputValue<");
  });

  test("an @if branch reads the subject narrowed by its test", () => {
    const text = checkFileOf([page("@let doc = name; @if (doc === undefined) { <p>none</p> } @else { <p>{{ doc }}</p> }")], outputFile);
    expect(text.indexOf("else"))
      .toBeLessThan(text.indexOf("void (doc);"));
  });

  test("a @match present case reads the subject in the branch its test holds", () => {
    const text = checkFileOf([page("@match name { @case present { <p>{{ name }}</p> } @default { <p>none</p> } }")], outputFile);
    const test = text.indexOf("if ((\$c[\"name\"]) !== undefined");
    expect(test)
      .toBeGreaterThan(-1);
    expect(test)
      .toBeLessThan(text.indexOf("void ($c[\"name\"]);"));
    expect(text.indexOf("void ($c[\"name\"]);"))
      .toBeLessThan(text.indexOf("else"));
  });

  test("a @match truthy case with a default narrows its body as an if-else", () => {
    const text = checkFileOf([page("@match name { @case truthy { <p>{{ name }}</p> } @default { <p>none</p> } }")], outputFile);
    expect(text)
      .toContain("if (($c[\"name\"]))");
    expect(text.indexOf("else"))
      .toBeGreaterThan(text.indexOf("void ($c[\"name\"]);"));
  });

  test("a @match falsy case with a default narrows its body as an if-else", () => {
    const text = checkFileOf([page("@match name { @case falsy { <p>none</p> } @default { <p>{{ name }}</p> } }")], outputFile);
    expect(text)
      .toContain("if (!($c[\"name\"]))");
    expect(text.indexOf("else"))
      .toBeGreaterThan(text.indexOf("if (!($c[\"name\"]))"));
  });

  test("a @match case that narrows nothing is emitted without a test", () => {
    const text = checkFileOf([page("@match name { @case \"a\" { <p>a</p> } @case present { <p>{{ name }}</p> } @default { <p>none</p> } }")], outputFile);
    expect(text)
      .toContain("if (($c[\"name\"]) !== undefined && ($c[\"name\"]) !== null)");
    expect(text.split("!== undefined").length - 1)
      .toBe(1);
  });

  test("a slot checks nothing", () => {
    const text = checkFileOf([page("<slot></slot>")], outputFile);
    expect(text)
      .toContain("export function check_Page");
    expect(text)
      .not
      .toContain("void (");
  });
});

/** The source of `@tinker/functional`, which a check reads `Maybe` and `Either` from. */
const functionalEntry = resolve("packages/functional/src/index.ts");

/** The source of `@tinker/core`, which a check reads `Output` and `ModelSignal` from. */
const coreEntry = resolve("packages/core/src/index.ts");

/** TypeScript's own library files, read once for all the programs below. */
const libraryFiles = new Map<string, ts.SourceFile | undefined>();

/**
 * The errors TypeScript reports for a component's file and the check of its template, both kept
 * in memory: the component is `Page`, in `/app/page.ts`.
 */
function typeErrorsOf(
  component: string,
  template: string | CheckedTemplate,
  extra: Readonly<Record<string, string>> = {},
): string[] {
  const checked = typeof template === "string" ? page(template) : template;
  const files = new Map([
    ["/app/page.ts", component],
    [outputFile, checkFileOf([checked], outputFile)],
    ...Object.entries(extra),
  ]);
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    types: [],
    paths: { "@tinker/functional": [functionalEntry], "@tinker/core": [coreEntry] },
  };
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, version) => {
    const text = files.get(name);
    if (text !== undefined) {
      return ts.createSourceFile(name, text, version);
    }
    if (!libraryFiles.has(name)) {
      libraryFiles.set(name, getSourceFile(name, version));
    }
    return libraryFiles.get(name);
  };
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (name) => files.has(name) || fileExists(name);
  const readFile = host.readFile.bind(host);
  host.readFile = (name) => files.get(name) ?? readFile(name);
  host.directoryExists = (name) => name === "/app" || ts.sys.directoryExists(name);
  const program = ts.createProgram([outputFile], options, host);
  // Only the files given are checked: the libraries they import are read, not checked.
  return [...files.keys()]
    .flatMap((name) => {
      const source = program.getSourceFile(name);
      return [
        ...program.getSyntacticDiagnostics(source),
        ...program.getSemanticDiagnostics(source),
      ];
    })
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
}

describe("the check of a @map, compiled by TypeScript", () => {
  const component = `export class Page {
    todos(): readonly { id: number; title: string; tags: string[] }[] { return []; }
    count(): number { return 0; }
    upper(text: string): string { return text; }
  }`;

  test("a template that reads what the items have compiles", () => {
    expect(typeErrorsOf(
      component,
      "@map todos(); let { title, tags: [first] }; track { id } { <p>{{ upper(title) }}{{ first }}</p> }",
    ))
      .toEqual([]);
  });

  test("a field the items do not have is an error, read or destructured", () => {
    expect(typeErrorsOf(component, "@map todos(); let todo { <p>{{ todo.nope }}</p> }"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
    expect(typeErrorsOf(component, "@map todos(); let { nope } { <p>{{ nope }}</p> }"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
  });

  test("an item passed where its type does not fit is an error", () => {
    expect(typeErrorsOf(component, "@map todos(); let { id } { <p>{{ upper(id) }}</p> }"))
      .toEqual([expect.stringContaining("'number' is not assignable to parameter of type 'string'")]);
  });

  test("an item whose type is a union keeps the whole union", () => {
    const mixed = `export class Page {
      values(): readonly (string | number)[] { return []; }
      upper(text: string): string { return text; }
    }`;
    expect(typeErrorsOf(mixed, "@map values(); let value { <p>{{ upper(value) }}</p> }"))
      .toEqual([expect.stringContaining("'string | number' is not assignable to parameter of type 'string'")]);
  });

  test("a list that is not an array is an error", () => {
    expect(typeErrorsOf(component, "@map count(); let n { <p>{{ n }}</p> }"))
      .toContainEqual(expect.stringContaining("does not satisfy the expected type"));
  });

  test("a track field the items do not have is an error", () => {
    expect(typeErrorsOf(component, "@map todos(); let todo; track { nope } { <p>{{ todo.id }}</p> }"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
  });
});

describe("the check of Maybe and Either items, compiled by TypeScript", () => {
  const component = `import type { Either, Maybe } from "@tinker/functional";
  export class Page {
    rows(): readonly { owner: Maybe<{ name: string }>; result: Either<number, Error> }[] { return []; }
    upper(text: string): string { return text; }
  }`;

  test("some, ok and error give the values of the cases, and an alternative their union", () => {
    expect(typeErrorsOf(
      component,
      "@map rows(); let { owner: some({ name }), result: ok(n) } { <p>{{ upper(name) }}{{ n + 1 }}</p> }",
    ))
      .toEqual([]);
    expect(typeErrorsOf(
      component,
      "@map rows(); let { result: error(e) } { <p>{{ e.message }}</p> }",
    ))
      .toEqual([]);
    expect(typeErrorsOf(
      component,
      "@map rows(); let { result: ok(v) | error(v) } { <p>{{ upper(v) }}</p> }",
    ))
      .toEqual([expect.stringContaining("'number | Error' is not assignable to parameter of type 'string'")]);
  });

  test("a field the Some's value does not have is an error", () => {
    expect(typeErrorsOf(component, "@map rows(); let { owner: some({ nope }) } { <p>{{ nope }}</p> }"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
  });
});

describe("the check of @case bindings, compiled by TypeScript", () => {
  const component = `import type { Maybe } from "@tinker/functional";
  type Shape = { kind: "circle"; radius: number } | { kind: "square"; side: number };
  export class Page {
    shape(): Shape { return { kind: "circle", radius: 1 }; }
    value(): string | number { return 1; }
    owner(): { name: string } | null { return null; }
    maybe(): Maybe<{ name: string }> { return null as never; }
    upper(text: string): string { return text; }
    half(n: number): number { return n / 2; }
  }`;

  test("a literal field narrows a union to its case, and the names are read from it", () => {
    expect(typeErrorsOf(
      component,
      "@match shape() { @case { kind: \"circle\", radius } when radius > 0 { <p>{{ half(radius) }}</p> }"
      + " @case { kind: \"square\", side } { <p>{{ half(side) }}</p> } @default { <p>none</p> } }",
    ))
      .toEqual([]);
  });

  test("a field the narrowed case does not have is an error", () => {
    expect(typeErrorsOf(component, "@match shape() { @case { kind: \"circle\", side } { <p>{{ side }}</p> } @default { <p>none</p> } }"))
      .toEqual([expect.stringContaining("Property 'side' does not exist")]);
  });

  test("a typeof test narrows to its type, and present drops null", () => {
    expect(typeErrorsOf(
      component,
      "@match value() { @case string as text { <p>{{ upper(text) }}</p> } @case number as n { <p>{{ half(n) }}</p> } }"
      + "@match owner() { @case present as found { <p>{{ upper(found.name) }}</p> } @case null { <p>none</p> } }",
    ))
      .toEqual([]);
    expect(typeErrorsOf(component, "@match value() { @case number as n { <p>{{ upper(n) }}</p> } @default { <p>none</p> } }"))
      .toEqual([expect.stringContaining("'number' is not assignable to parameter of type 'string'")]);
  });

  test("the keys an object pattern reads, and its absent keys, pick the cases that have them", () => {
    const outcome = `type Outcome = { value: number } | { error: string };
    export class Page {
      outcome(): Outcome { return { value: 1 }; }
      upper(text: string): string { return text; }
      half(n: number): number { return n / 2; }
    }`;
    expect(typeErrorsOf(
      outcome,
      "@match outcome() { @case { value, error: absent } { <p>{{ half(value) }}</p> } @case { error } { <p>{{ upper(error) }}</p> } }",
    ))
      .toEqual([]);
    expect(typeErrorsOf(outcome, "@match outcome() { @case { error } { <p>{{ half(error) }}</p> } @default { <p>none</p> } }"))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
    expect(typeErrorsOf(outcome, "@match outcome() { @case { nope } { <p>{{ nope }}</p> } @default { <p>none</p> } }"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
  });

  test("some reads the value of a Maybe subject", () => {
    expect(typeErrorsOf(component, "@match maybe() { @case some({ name }) { <p>{{ upper(name) }}</p> } @case none { <p>none</p> } }"))
      .toEqual([]);
  });
});

describe("the check of a @let pattern, compiled by TypeScript", () => {
  const component = `import type { Either, Maybe } from "@tinker/functional";
  export class Page {
    user(): { name: string; address: { city: string } } { return null as never; }
    maybeUser(): Maybe<{ name: string }> { return null as never; }
    reply(): Either<number, string> { return null as never; }
    upper(text: string): string { return text; }
    half(n: number): number { return n / 2; }
  }`;
  const errorsOf = (template: string) => typeErrorsOf(component, template);

  test("a pattern that matches every value of the type binds its names to their types", () => {
    expect(errorsOf("@let { name, address: { city } } = user(); {{ upper(name) }}{{ upper(city) }}"))
      .toEqual([]);
    expect(errorsOf("@let { address: { city } } = user(); {{ half(city) }}"))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
    expect(errorsOf("@let ok(n) | error(n) = reply(); {{ half(n) }}"))
      .toEqual([expect.stringContaining("'string | number' is not assignable to parameter of type 'number'")]);
  });

  test("a pattern that may not match adds undefined to its names", () => {
    expect(errorsOf("@let some({ name }) = maybeUser(); {{ upper(name) }}"))
      .toEqual([expect.stringContaining("'string | undefined' is not assignable to parameter of type 'string'")]);
    expect(errorsOf("@let some({ name }) = maybeUser(); {{ upper(name ?? \"nobody\") }}"))
      .toEqual([]);
  });

  test("a key the value does not have is an error, and two patterns in one scope do not clash", () => {
    expect(errorsOf("@let { nope } = user(); {{ nope }}"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
    expect(errorsOf("@let some(a) = maybeUser(); @let some(b) = maybeUser(); {{ a?.name }}{{ b?.name }}"))
      .toEqual([]);
  });

  test("a @let of a name declares the value itself", () => {
    expect(checkFileOf([page("@let total = 2; {{ total }}")], outputFile))
      .toContain("const total = 2;");
  });
});

describe("the check that a @match is exhaustive, compiled by TypeScript", () => {
  const component = `import type { Either, Maybe } from "@tinker/functional";
  type User = { role: "admin"; name: string } | { role: "user"; name: string };
  export class Page {
    user(): User { return null as never; }
    member(): { role: "admin" | "user"; name: string } { return null as never; }
    result(): Either<number, Error> { return null as never; }
    shape(): Maybe<{ kind: "a" } | { kind: "b" }> { return null as never; }
    pair(): [Either<number, Error>, Either<string, Error>] { return null as never; }
    letter(): "a" | "b" | undefined { return undefined; }
    mixed(): string | number | boolean | { a: 1 } | (() => void) { return 1; }
    callable(): { a: 1 } | (() => void) { return null as never; }
    text(): string | null { return null; }
    flag(): boolean { return true; }
    count(): number { return 0; }
    digit(): 0 | 1 { return 0; }
    big(): bigint { return 0n; }
    loose(): any { return 1; }
    opaque(): unknown { return 1; }
    point(): [number, string] { return [1, ""]; }
    list(): readonly string[] { return []; }
    optional(): { a?: number } { return {}; }
    options(): { a?: number; b?: string } { return {}; }
    letters(): "a" | "b" | "c" { return "a"; }
    grade(): { score: number } { return { score: 0 }; }
    pairOfNumbers(): [number, number] { return [0, 0]; }
    maybeCount(): Maybe<number> { return null as never; }
    small(): 1 | 2 | 3 { return 1; }
    outcome(): { value: number } | { error: string } { return { value: 1 }; }
    either(): { a: 1 } | string { return ""; }
  }`;
  const errorsOf = (template: string) => typeErrorsOf(component, template);
  const unmatched = (type: string) => expect.stringContaining(`Type '${type}' does not satisfy the constraint 'never'`);

  test("a case for each case of a tagged union is exhaustive, and a missing case is an error", () => {
    expect(errorsOf("@match user() { @case { role: \"admin\", name } { <p>{{ name }}</p> } @case { role: \"user\" } { <p>u</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match user() { @case { role: \"admin\", name } { <p>{{ name }}</p> } }"))
      .toEqual([unmatched("{ role: \"user\"; name: string; }")]);
  });

  test("a union inside a field is split by the cases", () => {
    expect(errorsOf("@match member() { @case { role: \"admin\" } { <p>a</p> } @case { role: \"user\" } { <p>u</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match member() { @case { role: \"admin\" } { <p>a</p> } }"))
      .toEqual([unmatched("{ role: \"user\"; name: string; }")]);
  });

  test("ok and error cover an Either, some and none a Maybe, through the patterns of their values", () => {
    expect(errorsOf("@match result() { @case ok(n) { <p>{{ n }}</p> } @case error(e) { <p>{{ e.message }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match result() { @case ok(n) { <p>{{ n }}</p> } }"))
      .toEqual([unmatched("Left<Error>")]);
    expect(errorsOf("@match shape() { @case some({ kind: \"a\" }) { <p>a</p> } @case some({ kind: \"b\" }) { <p>b</p> } @case none { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match shape() { @case some({ kind: \"a\" }) { <p>a</p> } @case none { <p>-</p> } }"))
      .toEqual([unmatched("Some<{ kind: \"b\"; }>")]);
  });

  test("a tuple of independent values is covered item by item", () => {
    const cases = "@case [ok(n), ok(s)] { <p>{{ n }}{{ s }}</p> } @case [error(e), _] { <p>{{ e.message }}</p> }";
    expect(errorsOf(`@match pair() { ${cases} @case [_, error(e)] { <p>{{ e.message }}</p> } }`))
      .toEqual([]);
    expect(errorsOf(`@match pair() { ${cases} }`))
      .toEqual([expect.stringContaining("does not satisfy the constraint 'never'")]);
  });

  test("literals, alternatives, types and names cover what they match", () => {
    expect(errorsOf("@match letter() { @case \"a\" | \"b\" { <p>x</p> } @case undefined { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf(
      "@match mixed() { @case string { <p>s</p> } @case number { <p>n</p> } @case boolean { <p>b</p> }"
      + " @case object { <p>o</p> } @case function { <p>f</p> } }",
    ))
      .toEqual([]);
    expect(errorsOf("@match callable() { @case object { <p>o</p> } }"))
      .toEqual([unmatched("() => void")]);
    expect(errorsOf("@match count() { @case 0 { <p>0</p> } @case n { <p>{{ n }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case 0 { <p>0</p> } @case other as n { <p>{{ n }}</p> } }"))
      .toEqual([]);
  });

  test("truthy and falsy cover any type, in either order", () => {
    for (const subject of ["text()", "flag()", "count()", "big()", "opaque()", "user()", "digit()"]) {
      expect(errorsOf(`@match ${subject} { @case truthy { <p>t</p> } @case falsy { <p>f</p> } }`))
        .toEqual([]);
      expect(errorsOf(`@match ${subject} { @case falsy { <p>f</p> } @case truthy { <p>t</p> } }`))
        .toEqual([]);
    }
    expect(errorsOf("@match text() { @case falsy { <p>f</p> } }"))
      .toEqual([unmatched("string & $Truthy")]);
    expect(errorsOf("@match text() { @case falsy { <p>f</p> } @case string { <p>s</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match text() { @case truthy { <p>t</p> } }"))
      .toEqual([unmatched("\"\" | null")]);
  });

  test("present covers all but null and undefined, of a known type or of unknown", () => {
    expect(errorsOf("@match text() { @case present { <p>t</p> } @case null { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match opaque() { @case present { <p>t</p> } @case null | undefined { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match opaque() { @case present { <p>t</p> } }"))
      .toEqual([unmatched("null | undefined")]);
  });

  test("a guarded case and a regex cover nothing", () => {
    expect(errorsOf("@match count() { @case n when n > 0 { <p>{{ n }}</p> } }"))
      .toEqual([unmatched("number")]);
    expect(errorsOf("@match text() { @case /a/ { <p>a</p> } @case null { <p>-</p> } }"))
      .toEqual([unmatched("string")]);
  });

  test("relations, ranges and number literals cover number when they leave no gap", () => {
    expect(errorsOf("@match count() { @case < 60 { <p>a</p> } @case 60..89 { <p>b</p> } @case > 89 { <p>c</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case < 0 { <p>a</p> } @case 0 | 1 { <p>b</p> } @case > 0 as n { <p>{{ n }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case ..0 { <p>a</p> } @case 0.. { <p>b</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case <= 0 { <p>a</p> } @case > 0 { <p>b</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case < 60 { <p>a</p> } @case 60..89 { <p>b</p> } @case >= 90 { <p>c</p> } }"))
      .toEqual([unmatched("$Numbers<\"(89, 90)\">")]);
    expect(errorsOf("@match count() { @case < 0 { <p>a</p> } @case > 0 { <p>b</p> } }"))
      .toEqual([unmatched("$Numbers<\"[0, 0]\">")]);
    expect(errorsOf("@match count() { @case 0.. { <p>a</p> } @case \"x\" { <p>b</p> } }"))
      .toEqual([unmatched("$Numbers<\"(-inf, 0)\">")]);
    expect(errorsOf("@match count() { @case < \"x\" { <p>a</p> } @case >= 0 { <p>b</p> } }"))
      .toEqual([unmatched("$Numbers<\"(-inf, 0)\">")]);
    expect(errorsOf("@match count() { @case -2.5..-0.25 { <p>a</p> } @case ..-2.5 { <p>b</p> } @case -0.25.. { <p>c</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case -2.5..-0.25 { <p>a</p> } @case ..-2.75 { <p>b</p> } @case > 0 { <p>c</p> } }"))
      .toEqual([unmatched("$Numbers<\"(-2.75, -2.5)\" | \"(-0.25, 0]\">")]);
    // A bound TypeScript writes with an exponent (1e+21) makes no interval: it covers nothing.
    expect(errorsOf("@match count() { @case < 1 { <p>a</p> } @case 1..1000000000000000000000 { <p>b</p> } @case > 5 { <p>c</p> } }"))
      .toEqual([unmatched("$Numbers<\"[1, 5]\">")]);
  });

  test("ranges and relations cover number inside a field or an item", () => {
    expect(errorsOf("@match grade() { @case { score: < 60 } { <p>a</p> } @case { score: >= 60 } { <p>b</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match grade() { @case { score: < 60 } { <p>a</p> } @case { score: > 60 } { <p>b</p> } }"))
      .toEqual([unmatched("{ score: $Numbers<\"[60, 60]\">; }")]);
    expect(errorsOf("@match pairOfNumbers() { @case [< 0, _] { <p>a</p> } @case [_, 0..] { <p>b</p> } @case [>= 0, < 0] { <p>c</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match maybeCount() { @case some(< 0) { <p>a</p> } @case some(0..) { <p>b</p> } @case none { <p>-</p> } }"))
      .toEqual([]);
  });

  test("ranges and relations take the literals they match out of a union of number literals", () => {
    expect(errorsOf("@match small() { @case ..2 { <p>a</p> } @case 3 { <p>b</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match small() { @case < 2 { <p>a</p> } @case >= 2 { <p>b</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match small() { @case 1..2 { <p>a</p> } }"))
      .toEqual([unmatched("3")]);
    expect(errorsOf("@match small() { @case > 1 { <p>a</p> } @case 0..0.5 { <p>b</p> } }"))
      .toEqual([unmatched("1")]);
  });

  test("a set of numbers is no object, and may be falsy", () => {
    expect(errorsOf("@match count() { @case > 0 { <p>a</p> } @case object { <p>o</p> } }"))
      .toEqual([unmatched("$Numbers<\"(-inf, 0]\">")]);
    expect(errorsOf("@match count() { @case > 0 { <p>a</p> } @case {} { <p>o</p> } }"))
      .toEqual([unmatched("$Numbers<\"(-inf, 0]\">")]);
    expect(errorsOf("@match count() { @case > 0 { <p>a</p> } @case truthy { <p>t</p> } }"))
      .toEqual([unmatched("0")]);
    expect(errorsOf("@match count() { @case > 0 { <p>a</p> } @case truthy { <p>t</p> } @case falsy { <p>f</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match text() { @case falsy { <p>f</p> } @case object { <p>o</p> } }"))
      .toEqual([unmatched("string & $Truthy")]);
  });

  test("not leaves what its pattern may match, and !== the literal", () => {
    expect(errorsOf("@match letters() { @case not \"a\" { <p>x</p> } @case \"a\" { <p>a</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match text() { @case not null { <p>x</p> } @case null { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match text() { @case null { <p>-</p> } @case not null { <p>x</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case !== 3 { <p>x</p> } @case 3 { <p>3</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match letters() { @case !== \"a\" { <p>x</p> } }"))
      .toEqual([unmatched("\"a\"")]);
    expect(errorsOf("@match count() { @case not 0..3 { <p>x</p> } }"))
      .toEqual([unmatched("number")]);
  });

  test("an array pattern covers the tuples of its length, item by item", () => {
    expect(errorsOf("@match point() { @case [n, s] { <p>{{ n }}{{ s }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match point() { @case [n, ...rest] { <p>{{ n }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match point() { @case [n] { <p>{{ n }}</p> } }"))
      .toEqual([unmatched("[number, string]")]);
    expect(errorsOf("@match list() { @case [] { <p>-</p> } @case [first, ...rest] { <p>{{ first }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match list() { @case [] { <p>-</p> } @case [only] { <p>{{ only }}</p> } @case [a, b, ...rest] { <p>{{ a }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match list() { @case [] { <p>-</p> } @case [only] { <p>{{ only }}</p> } }"))
      .toEqual([unmatched("[string, string, ...string[]]")]);
    expect(errorsOf("@match list() { @case [first, ...rest] { <p>{{ first }}</p> } }"))
      .toEqual([unmatched("[]")]);
    expect(errorsOf("@match count() { @case [] { <p>-</p> } }"))
      .toEqual([unmatched("number")]);
  });

  test("an object pattern covers the objects with its keys and none of its absent keys", () => {
    expect(errorsOf("@match optional() { @case { a } { <p>{{ a }}</p> } }"))
      .toEqual([unmatched("{}")]);
    expect(errorsOf("@match optional() { @case { a } { <p>{{ a }}</p> } @case { a: absent } { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match optional() { @case { a: absent } { <p>-</p> } @case { a: number } { <p>n</p> } }"))
      .toEqual([unmatched("{ a: undefined; }")]);
    expect(errorsOf(
      "@match options() { @case { a, b } { <p>{{ a }}</p> } @case { a: absent } { <p>-</p> } @case { b: absent } { <p>-</p> } }",
    ))
      .toEqual([]);
    expect(errorsOf("@match outcome() { @case { error: absent } { <p>v</p> } @case { error } { <p>{{ error }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match outcome() { @case { error: absent } { <p>v</p> } }"))
      .toEqual([unmatched("{ error: string; }")]);
    expect(errorsOf("@match either() { @case {} { <p>o</p> } }"))
      .toEqual([unmatched("string")]);
    expect(errorsOf("@match callable() { @case {} { <p>o</p> } }"))
      .toEqual([unmatched("() => void")]);
  });

  test("a subject of type any, a default, an @if and a @match without a subject are not checked", () => {
    expect(errorsOf("@match loose() { @case 1 { <p>1</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match count() { @case 1 { <p>1</p> } @default { <p>-</p> } }"))
      .toEqual([]);
    expect(errorsOf("@if (count()) { <p>1</p> } @match { @case _ when flag() { <p>f</p> } }"))
      .toEqual([]);
  });
});

describe("the check of references and handlers, compiled by TypeScript", () => {
  const component = `export class Page {
    upper(text: string): string { return text; }
    half(n: number): number { return n / 2; }
  }`;
  const dirs = {
    "/app/dirs.ts": `import { model, output } from "@tinker/core";
    export class Pick {
      readonly picked = output<number>();
      private readonly gone = output<string>();
      readonly value = model<string>();
      label = "x";
    }`,
  };
  const pick = directive("Pick", "[pick]", ["picked", "gone", "value", "label"], { exportAs: "picker" });

  test("an element reference is its element type, and a DOM event its event type", () => {
    expect(typeErrorsOf(component, "<input #box (input)=\"upper(box.value)\">"))
      .toEqual([]);
    expect(typeErrorsOf(component, "<input #box (input)=\"half(box.value)\">"))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
    expect(typeErrorsOf(component, "<button (click)=\"half($event)\"></button>"))
      .toEqual([expect.stringContaining("'PointerEvent' is not assignable to parameter of type 'number'")]);
  });

  test("an output's value is $event, private or not, and a model's change too", () => {
    expect(typeErrorsOf(
      component,
      pageWith("<b pick (picked)=\"half($event)\" (gone)=\"upper($event)\" (valueChange)=\"upper($event)\"></b>", [pick]),
      dirs,
    ))
      .toEqual([]);
    expect(typeErrorsOf(component, pageWith("<b pick (picked)=\"upper($event)\"></b>", [pick]), dirs))
      .toEqual([expect.stringContaining("'number' is not assignable to parameter of type 'string'")]);
  });

  test("a member that is not an output leaves the DOM event", () => {
    expect(typeErrorsOf(component, pageWith("<b pick (label)=\"half($event)\"></b>", [pick]), dirs))
      .toEqual([expect.stringContaining("'Event' is not assignable to parameter of type 'number'")]);
  });

  test("a reference to a directive by its exportAs is its instance", () => {
    expect(typeErrorsOf(component, pageWith("<b pick #p=\"picker\"></b>{{ upper(p.label) }}", [pick]), dirs))
      .toEqual([]);
    expect(typeErrorsOf(component, pageWith("<b pick #p=\"picker\"></b>{{ p.nope }}", [pick]), dirs))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
  });
});

describe("the check of a template's let- names, compiled by TypeScript", () => {
  const component = `export class Page {
    upper(text: string): string { return text; }
  }`;
  const outlet = directive("Outlet", "[outlet]", ["outlet", "context"]);
  const dirs = {
    "/app/dirs.ts": `export class Outlet {
      readonly outlet: unknown = undefined;
      readonly context: unknown = undefined;
    }`,
  };

  test("a let- name has the type its outlets give it", () => {
    const template = (context: string) => pageWith(
      `<template #row let-item><p>{{ upper(item) }}</p></template>`
      + `<tk-container [outlet]="row" [context]="${context}"></tk-container>`,
      [outlet],
    );
    expect(typeErrorsOf(component, template("{ item: 'a' }"), dirs))
      .toEqual([]);
    expect(typeErrorsOf(component, template("{ item: 1 }"), dirs))
      .toEqual([expect.stringContaining("'number' is not assignable to parameter of type 'string'")]);
    expect(typeErrorsOf(component, template("{ other: 'a' }"), dirs))
      .toEqual([expect.stringContaining("Property 'item' does not exist")]);
  });
});

describe("the check of two-way bindings, compiled by TypeScript", () => {
  const component = `import { computed, signal } from "@tinker/core";
  export class Page {
    readonly name = signal("a");
    readonly count = signal(1);
    readonly upper = computed(() => "A");
  }`;

  test("a writable signal of the property's type compiles; a read-only one, or another type, does not", () => {
    expect(typeErrorsOf(component, "<input [(value)]=\"name\">"))
      .toEqual([]);
    expect(typeErrorsOf(component, "<input [(value)]=\"upper\">"))
      .toEqual([expect.stringContaining("Property 'set' is missing")]);
    expect(typeErrorsOf(component, "<input [(value)]=\"count\">"))
      .toEqual([expect.stringContaining("Type 'number' is not assignable to type")]);
  });
});

describe("the check of DOM property bindings, compiled by TypeScript", () => {
  const component = `import { TrustedHtml } from "@tinker/core";
  export class Page {
    name(): string { return "a"; }
    count(): number { return 1; }
    html(): TrustedHtml { return null as never; }
  }`;

  test("a value of the property's type, or a trusted value, compiles", () => {
    expect(typeErrorsOf(
      component,
      "<input [value]=\"name()\" [disabled]=\"true\"><div [innerhtml]=\"html()\"></div><tk-x [anything]=\"count()\"></tk-x>",
    ))
      .toEqual([]);
  });

  test("a value of another type, or a property the element does not have, is an error", () => {
    expect(typeErrorsOf(component, "<input [disabled]=\"name()\">"))
      .toEqual([expect.stringContaining("Type 'string' is not assignable to type")]);
    expect(typeErrorsOf(component, "<input [nope]=\"name()\">"))
      .toEqual([expect.stringContaining("<input> has no input or property 'nope'")]);
  });
});

describe("the check of a component's element, compiled by TypeScript", () => {
  const component = `export class Page {
    count(): number { return 1; }
    pick(value: string): void { void value; }
    done(): void {}
  }`;
  const dirs = {
    "/app/dirs.ts": `import { input, output } from "@tinker/core";
    export class Child {
      readonly size = input<number>();
      readonly label = input.optional("x");
      readonly picked = output<string>();
    }
    export class Tip {
      readonly tip = input<string>();
    }`,
  };
  const child = directive("Child", "tk-child", ["size", "label", "picked"], {
    isComponent: true,
    inputs: { size: "size", label: "label" },
    requiredInputs: ["size"],
  });
  const tip = directive("Tip", "[tip]", ["tip"], { inputs: { tip: "tip" }, requiredInputs: ["tip"] });

  test("a required input bound by a binding, a two-way binding or an attribute compiles", () => {
    expect(typeErrorsOf(
      component,
      pageWith("<tk-child [size]=\"count()\"></tk-child><b tip=\"hi\"></b><b [tip]=\"'hi'\"></b><b [TIP]=\"'hi'\"></b>", [child, tip]),
      dirs,
    ))
      .toEqual([]);
  });

  test("a required input that nothing binds is an error naming the element, the class and the input", () => {
    expect(typeErrorsOf(component, pageWith("<tk-child></tk-child>", [child]), dirs))
      .toEqual([expect.stringContaining("<tk-child>: the required input 'size' of Child is not bound")]);
    expect(typeErrorsOf(component, pageWith("<tk-child></tk-child><tk-child></tk-child>", [child]), dirs))
      .toEqual([
        expect.stringContaining("the required input 'size' of Child is not bound"),
        expect.stringContaining("the required input 'size' of Child is not bound"),
      ]);
    expect(typeErrorsOf(component, pageWith("<tk-child [size]=\"1\" [tip.size]=\"2\"></tk-child>", [child]), dirs))
      .toEqual([]);
    expect(checkFileOf([pageWith("<tk-child [(size)]=\"n\"></tk-child>", [child])], outputFile))
      .not
      .toContain("$required");
    expect(typeErrorsOf(component, pageWith("<tk-child [label]=\"'a'\"></tk-child>", [child]), dirs))
      .toEqual([expect.stringContaining("the required input 'size' of Child is not bound")]);
  });

  test("a binding that names another directive does not bind a required input", () => {
    const text = checkFileOf([pageWith("<b tip [other.tip]=\"'a'\"></b>", [tip])], outputFile);
    expect(text)
      .not
      .toContain("$required");
    const unbound = checkFileOf([pageWith("<tk-child [x.size]=\"1\"></tk-child>", [child])], outputFile);
    expect(unbound)
      .toContain("the required input 'size' of Child is not bound");
  });

  test("on a component's element, an HTMLElement property compiles, and an unknown name is an error", () => {
    expect(typeErrorsOf(component, pageWith("<tk-child [size]=\"1\" [hidden]=\"true\" [title]=\"'t'\"></tk-child>", [child]), dirs))
      .toEqual([]);
    expect(typeErrorsOf(component, pageWith("<tk-child [size]=\"1\" [sizze]=\"3\"></tk-child>", [child]), dirs))
      .toEqual([expect.stringContaining("<tk-child> has no input or property 'sizze'")]);
  });

  test("an event that is an output, or a DOM event, compiles; another name is an error", () => {
    expect(typeErrorsOf(component, pageWith("<tk-child [size]=\"1\" (picked)=\"pick($event)\" (click)=\"done()\"></tk-child>", [child]), dirs))
      .toEqual([]);
    expect(typeErrorsOf(component, pageWith("<tk-child [size]=\"1\" (pickedd)=\"done()\"></tk-child>", [child]), dirs))
      .toEqual([expect.stringContaining("<tk-child> has no output 'pickedd', and 'pickedd' is not a DOM event")]);
  });

  test("an element with no directive or component takes any event name", () => {
    expect(typeErrorsOf(component, "<div (custom-thing)=\"done()\"></div>"))
      .toEqual([]);
  });
});

describe("the check of resource patterns, compiled by TypeScript", () => {
  const component = `import type { Resource } from "@tinker/core";
  import type { Maybe } from "@tinker/functional";
  export class Page {
    user!: Resource<{ name: string }, TypeError>;
    settings!: Resource<number>;
    maybe!: Maybe<Resource<number>>;
    upper(text: string): string { return text; }
    half(n: number): number { return n / 2; }
  }`;
  const errorsOf = (template: string | CheckedTemplate) => typeErrorsOf(component, template);
  const unmatched = (type: string) => expect.stringContaining(`Type '${type}' does not satisfy the constraint 'never'`);
  const all = "@case loading { <p>…</p> } @case failed(e) { <p>{{ e.message }}</p> } @case empty { <p>-</p> }";

  test("ready binds the value and failed the error, with their types", () => {
    expect(errorsOf(`@match user { ${all} @case ready({ name }) { <p>{{ upper(name) }}</p> } }`))
      .toEqual([]);
    expect(errorsOf(`@match user { ${all} @case ready({ name }) { <p>{{ half(name) }}</p> } }`))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
    expect(errorsOf("@match user { @case failed(e) { <p>{{ half(e) }}</p> } @default { <p>-</p> } }"))
      .toEqual([expect.stringContaining("'TypeError' is not assignable to parameter of type 'number'")]);
  });

  test("the four cases cover a resource, and a missing one is named", () => {
    expect(errorsOf(`@match user { ${all} @case ready { <p>r</p> } }`))
      .toEqual([]);
    expect(errorsOf("@match user { @case failed { <p>f</p> } @case empty { <p>-</p> } @case ready { <p>r</p> } }"))
      .toEqual([unmatched("$Loading<Resource<{ name: string; }, TypeError>>")]);
    expect(errorsOf("@match user { @case loading { <p>…</p> } @case failed { <p>f</p> } @case ready { <p>r</p> } }"))
      .toEqual([unmatched("$Empty<Resource<{ name: string; }, TypeError>>")]);
    expect(errorsOf("@match settings { @case loading | empty | failed { <p>-</p> } @case ready(1) { <p>1</p> } }"))
      .toEqual([unmatched("$Ready<Resource<number, Error>, $Numbers<\"(-inf, 1)\" | \"(1, inf)\">>")]);
  });

  test("resources are covered inside tuples and other patterns", () => {
    const cases = "@case [ready(u), ready(n)] { <p>{{ upper(u.name) }}{{ half(n) }}</p> } @case [failed(e), _] | [_, failed(e)] { <p>{{ e.message }}</p> }";
    expect(errorsOf(`@match [user, settings] { ${cases} @case _ { <p>…</p> } }`))
      .toEqual([]);
    expect(errorsOf(`@match [user, settings] { ${cases} }`))
      .toEqual([expect.stringContaining("does not satisfy the constraint 'never'")]);
    expect(errorsOf("@match maybe { @case some(ready(n)) { <p>{{ half(n) }}</p> } @case some(loading | empty | failed) | none { <p>-</p> } }"))
      .toEqual([]);
  });

  test("other patterns see a case as the resource it is, with its signals", () => {
    // Every resource has an error signal, so { error: absent } matches none, and covers none.
    expect(errorsOf("@match user { @case failed { <p>f</p> } @case { error: absent } { <p>x</p> } }"))
      .toEqual([unmatched("$Loading<Resource<{ name: string; }, TypeError>> | $Empty<Resource<{ name: string; }, TypeError>> | $Ready<Resource<{ name: string; }, TypeError>, { ...; }>")]);
    // Every resource has a value signal, so { value } covers what loading leaves, and binds it.
    expect(errorsOf("@match user { @case loading { <p>l</p> } @case { value } { <p>{{ value().name }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@match user { @case ready({ name: \"Ada\" }) { <p>1</p> } @case object { <p>o</p> } }"))
      .toEqual([]);
  });

  test("@with binds the error and the value with their types, and needs no block for each state", () => {
    expect(errorsOf("@with (user) { @ready ({ name }) { <p>{{ upper(name) }}</p> } @error (e) { <p>{{ e.message }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@with (user) { @ready ({ name }) { <p>{{ half(name) }}</p> } }"))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
    expect(errorsOf("@with (user) { @ready ({ nope }) { <p>{{ nope }}</p> } }"))
      .toEqual([expect.stringContaining("Property 'nope' does not exist")]);
  });

  test("each @with block reads $value and $error, with the resource's types", () => {
    expect(errorsOf("@with (user) { @loading { <p>{{ upper($value.name) }}{{ $error?.message }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@with (user) { @loading { <p>{{ half($value.name) }}</p> } }"))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
    expect(errorsOf("@with (user) { @error { <p>{{ $error.message }}</p> } }"))
      .toEqual([expect.stringContaining("possibly 'undefined'")]);
    expect(errorsOf("<p>{{ $value }}</p>"))
      .toEqual([expect.stringContaining("Property '$value' does not exist")]);
  });

  test("@fetched and @written bind the value as @ready does", () => {
    expect(errorsOf("@with (user) { @fetched ({ name }) { <p>{{ upper(name) }}</p> } @written (u) { <p>{{ upper(u.name) }}</p> } }"))
      .toEqual([]);
    expect(errorsOf("@with (user) { @fetched ({ name }) { <p>{{ half(name) }}</p> } }"))
      .toEqual([expect.stringContaining("'string' is not assignable to parameter of type 'number'")]);
  });

  test("@fetched and @written cover nothing a type can name, so they leave every ready case", () => {
    // A @with is not checked for exhaustiveness: this match is made exhaustive by hand.
    const checked = page("@with (user) { @loading { l } @error { e } @empty { - } @fetched { f } @written { w } }");
    const nodes = checked.nodes.map((node) => (node.kind === "match" ? { ...node, exhaustive: true as const } : node));
    expect(errorsOf({ ...checked, nodes }))
      .toEqual([unmatched("$Ready<Resource<{ name: string; }, TypeError>, { name: string; }>")]);
  });

  test("the subject of @with must be a resource", () => {
    expect(errorsOf("@with (half(1)) { @ready { <p>r</p> } }"))
      .toEqual([expect.stringContaining("'number' is not assignable to parameter of type 'Resource<unknown, unknown>'")]);
    expect(errorsOf("@with (maybe) { @ready { <p>r</p> } }"))
      .toEqual([expect.stringContaining("is not assignable to parameter of type 'Resource<unknown, unknown>'")]);
  });

  test("a @let of a ready resource may not match, so its name may be undefined", () => {
    expect(errorsOf("@let ready({ name }) = user; {{ upper(name) }}"))
      .toEqual([expect.stringContaining("'string | undefined' is not assignable to parameter of type 'string'")]);
  });
});
