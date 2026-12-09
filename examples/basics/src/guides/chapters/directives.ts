// Chapter 8 of the guides: directives. It starts with the simplest use, a generated directive on
// an element, then covers host bindings and listeners, inputs set by an attribute, exportAs, and
// services provided for each element. The samples are data, shown by CodeBlock, and each one was
// built and run in a generated app. The prose avoids the at sign before a keyword, since the
// template reads it as the start of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const GENERATE = "tinker generate directive highlight";

const HIGHLIGHT = [
  "import { Directive, signal } from \"@tinker/core\";",
  "",
  "@Directive({",
  "  selector: \"[app-highlight]\",",
  "  exportAs: \"highlight\",",
  "  host: {",
  "    \"[class.highlighted]\": \"hovered()\",",
  "    \"(mouseenter)\": \"enter()\",",
  "    \"(mouseleave)\": \"leave()\",",
  "  },",
  "})",
  "export class HighlightDirective {",
  "  readonly hovered = signal(false);",
  "",
  "  enter(): void {",
  "    this.hovered.set(true);",
  "  }",
  "",
  "  leave(): void {",
  "    this.hovered.set(false);",
  "  }",
  "}",
].join("\n");

const USE_HIGHLIGHT = [
  "<p app-highlight #hl=\"highlight\" [class.note]=\"hl.hovered()\">",
  "  Hover me: {{ hl.hovered() ? \"hovered\" : \"not hovered\" }}",
  "</p>",
].join("\n");

const TALLY = [
  "import { Directive, inject, Injectable, input, signal } from \"@tinker/core\";",
  "",
  "@Injectable()",
  "export class TallyStore {",
  "  readonly count = signal(0);",
  "}",
  "",
  "@Directive({",
  "  selector: \"[app-tally]\",",
  "  exportAs: \"tally\",",
  "  host: {",
  "    \"[attr.title]\": \"label()\",",
  "    \"(click)\": \"bump()\",",
  "  },",
  "  providers: [TallyStore],",
  "})",
  "export class TallyDirective {",
  "  readonly label = input.optional(\"Click to count\");",
  "  private readonly store = inject(TallyStore);",
  "",
  "  readonly count = this.store.count;",
  "",
  "  bump(): void {",
  "    this.store.count.update((count) => count + 1);",
  "  }",
  "}",
].join("\n");

const USE_TALLY = [
  "<button app-tally label=\"First\" #first=\"tally\">First: {{ first.count() }}</button>",
  "<button app-tally label=\"Second\" #second=\"tally\">Second: {{ second.count() }}</button>",
].join("\n");

const IMPORTS = [
  "// the component that uses the directives lists them in its imports:",
  "imports: [HighlightDirective, TallyDirective],",
].join("\n");

@Component({
  selector: "tk-directives",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 8</p>
      <h1 i18n>Directives</h1>
      <p class="lede" i18n>
        A directive adds behaviour to an element that is already in the template: a class that
        follows the pointer, a click that counts, a title. It is put on the element as an attribute.
        The first section is the simplest use: a generated directive on a paragraph.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        Run <code>tinker generate directive</code> with a name. It writes a directive whose selector
        is the app's prefix, a dash, and the name, in brackets, so it matches an attribute of that
        name. It is added to the root component's imports:
      </p>
      <tk-code-block [code]="generate"></tk-code-block>
      <p i18n>
        The generated class has no behaviour yet. This one marks its element while the pointer is
        over it, by listening to the mouse events and binding a class to a signal:
      </p>
      <tk-code-block [code]="highlight"></tk-code-block>
      <p i18n>
        Put the attribute on any element. The reference <code>#hl</code> names the directive, so the
        template can read its signal:
      </p>
      <tk-code-block [code]="useHighlight"></tk-code-block>

      <h2 i18n>Host bindings and listeners</h2>
      <p i18n>
        The <code>host</code> option of the decorator binds things to the element the directive is
        on. A key in brackets binds a property or a class, or an attribute such as
        <code>[attr.title]</code>. A key in parentheses listens to an event, and calls a method of
        the directive. The directive's own methods are the handlers, so they can change its signals.
      </p>

      <h2 i18n>Inputs set by an attribute</h2>
      <p i18n>
        An input of a directive is declared with <code>input</code>, as in a component. The
        attribute with the name of the input sets it, as a plain string, or a binding sets it to a
        value. The next directive sets the title of its button from a <code>label</code> attribute:
      </p>
      <tk-code-block [code]="tally"></tk-code-block>
      <p i18n>
        The second button in the template below has its own count and its own label, because each
        element gets its own copy of the directive's providers. The reference
        <code>#first="tally"</code> reads the directive's <code>exportAs</code> name, so the template
        can read <code>count</code> from it:
      </p>
      <tk-code-block [code]="useTally"></tk-code-block>
      <tk-code-block [code]="imports"></tk-code-block>

      <h2 i18n>Services per element</h2>
      <p i18n>
        A directive lists the services it needs in its <code>providers</code>. Each element that has
        the directive gets its own instance, and the directive and the directives on the same element
        and its children can inject it. The counts above are separate because of this.
      </p>

      <h2 i18n>Mistakes the build catches</h2>
      <p i18n>
        A reference that names an <code>exportAs</code> no directive on the element has stops the
        build, and names the element. Writing <code>#first="tally"</code> where the directive does not
        declare <code>tally</code> gives an error such as "no directive on the button is exported as
        tally". Fix the name in the directive, or in the template, so the two match.
      </p>

      <h2 i18n>Testing a directive</h2>
      <p i18n>
        A directive is tested inside a small component that uses it. The testing chapter shows how.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class Directives {
  readonly generate = GENERATE;
  readonly highlight = HIGHLIGHT;
  readonly useHighlight = USE_HIGHLIGHT;
  readonly tally = TALLY;
  readonly useTally = USE_TALLY;
  readonly imports = IMPORTS;
}
