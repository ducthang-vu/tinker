// Chapter 2 of the guides: writing a component. It starts with the simplest use, a generated
// component shown in a page, then goes through its template, its inputs and outputs, its state,
// and its test. The samples are data, shown by CodeBlock, and each one was run in a built app.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const GENERATE = "tinker generate component greeting";

const GENERATED_FILES = [
  "src/greeting/greeting.ts       the component",
  "src/greeting/greeting.test.ts  its test",
  "src/app.ts                     the greeting is added to its imports",
].join("\n");

const GREETING = [
  "import { Component } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-greeting\",",
  "  template: `<p i18n>Hello, {{ name }}!</p>`,",
  "})",
  "export class GreetingComponent {",
  "  readonly name = \"world\";",
  "}",
].join("\n");

const USE_GREETING = [
  "import { Component } from \"@tinker/core\";",
  "import { GreetingComponent } from \"./greeting/greeting.ts\";",
  "",
  "@Component({",
  "  selector: \"app-root\",",
  "  template: `<app-greeting></app-greeting>`,",
  "  imports: [GreetingComponent],",
  "})",
  "export class App {}",
].join("\n");

const TEMPLATE_FILE = [
  "// src/card/card.ts",
  "import { Component, input } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-card\",",
  "  templateUrl: \"./card.html\",",
  "  styleUrls: [\"./card.css\"],",
  "})",
  "export class CardComponent {",
  "  readonly title = input.optional(\"Untitled\");",
  "}",
].join("\n");

const CARD_HTML = [
  "<!-- src/card/card.html -->",
  "<article class=\"card\"><h2>{{ title() }}</h2></article>",
].join("\n");

const CARD_CSS = [
  "/* src/card/card.css */",
  ".card { border: 1px solid #ccc; padding: 1rem; border-radius: 8px; }",
].join("\n");

const TEMPLATE_SYNTAX = [
  "<p>{{ name }}</p>                          text: the value of an expression",
  "<button (click)=\"increment()\">+1</button>  an event: call a method",
  "<p [class.done]=\"todo.done\">…</p>          a class, set by a condition",
  "<app-price [amount]=\"total\"></app-price>   an input, set from a value",
  "@if (count > 0) { <p>Some</p> } @else { <p>None</p> }",
  "@map items; let item; track item.id { <li>{{ $index + 1 }}. {{ item.title }}</li> }",
].join("\n");

const PRICE = [
  "import { Component, input } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-price\",",
  "  template: `<p i18n>{{ amount() }} {{ currency() }}</p>`,",
  "})",
  "export class PriceComponent {",
  "  readonly amount = input<number>();",
  "  readonly currency = input.optional(\"EUR\");",
  "}",
].join("\n");

const USE_PRICE = "<app-price [amount]=\"total\" currency=\"USD\"></app-price>";

const RATING = [
  "import { Component, output } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-rating\",",
  "  template: `<button (click)=\"pick(5)\">5 stars</button>`,",
  "})",
  "export class RatingComponent {",
  "  private readonly rated = output<number>();",
  "",
  "  pick(stars: number): void {",
  "    this.rated.emit(stars);",
  "  }",
  "}",
].join("\n");

const USE_RATING = "<app-rating (rated)=\"onRated($event)\"></app-rating>";

const COUNTER = [
  "import { Component, signal } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-counter\",",
  "  template: `",
  "    <p i18n>Count: {{ count() }}</p>",
  "    <button (click)=\"increment()\">+1</button>",
  "  `,",
  "})",
  "export class CounterComponent {",
  "  readonly count = signal(0);",
  "",
  "  increment(): void {",
  "    this.count.update((count) => count + 1);",
  "  }",
  "}",
].join("\n");

const TEST = [
  "import { describe, expect, test } from \"vitest\";",
  "import { GreetingComponent } from \"./greeting.ts\";",
  "",
  "describe(\"GreetingComponent\", () => {",
  "  test(\"is created\", () => {",
  "    expect(new GreetingComponent()).toBeInstanceOf(GreetingComponent);",
  "  });",
  "});",
].join("\n");

@Component({
  selector: "tk-writing-a-component",
  styles: `
    tk-writing-a-component { display: block; max-width: 46rem; }
  `,
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 2</p>
      <h1 i18n>Writing a component</h1>
      <p class="lede" i18n>
        A component is a class with the Component decorator. It has a selector, a
        template, and the components its template uses. The first section is the simplest use;
        the rest covers each part of a component.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        Run <code>tinker generate component</code> with a name, in the app's folder. It writes a
        component with its test, and adds the component to the root component's imports.
      </p>
      <tk-code-block [code]="generate"></tk-code-block>
      <p i18n>The command writes these files:</p>
      <tk-code-block [code]="generatedFiles"></tk-code-block>
      <p i18n>
        The component is a class in <code>src/greeting/greeting.ts</code>. Change its template to
        say hello:
      </p>
      <tk-code-block [code]="greeting"></tk-code-block>
      <p i18n>
        Then show it in the root component's template. The generator added the class to
        <code>imports</code>, so the template can use its selector, <code>app-greeting</code>:
      </p>
      <tk-code-block [code]="useGreeting"></tk-code-block>
      <p class="note" i18n>
        A component can be used in a template only when its class is in that template's
        <code>imports</code>.
      </p>

      <h2 i18n>What the generator writes</h2>
      <p i18n>
        The name is lower case letters, digits and dashes, starting with a letter. The component's
        class is the name in pascal case with <code>Component</code> after it:
        <code>greeting</code> gives <code>GreetingComponent</code>. Its selector is the app's
        prefix, a dash, and the name: <code>app-greeting</code> in an app made with the default
        prefix, which is in <code>tinker.json</code>. Add <code>--dry-run</code> to see the files
        without writing them.
      </p>

      <h2 i18n>The template</h2>
      <p i18n>
        The template is either a string in <code>template</code>, or a file named by
        <code>templateUrl</code>. A file sits next to the component, in the same folder. Here is
        the syntax a template uses, with one line for each form:
      </p>
      <tk-code-block [code]="templateSyntax"></tk-code-block>
      <p i18n>
        The block forms, the conditional and the list, put their markup in braces, as the lines
        above show. The list form repeats its markup for each item, and <code>track</code> gives
        each item its identity, so a row keeps its element when the list changes.
      </p>

      <h2 i18n>Styles</h2>
      <p i18n>
        The CSS of a component is in <code>styles</code>, as a string, or in the files named by
        <code>styleUrls</code>. Put the files in the component's folder, with the component.
      </p>
      <tk-code-block [code]="templateFile"></tk-code-block>
      <tk-code-block [code]="cardHtml"></tk-code-block>
      <tk-code-block [code]="cardCss"></tk-code-block>
      <p i18n>Use it like the greeting, with its title as an attribute:</p>
      <tk-code-block [code]="useCard"></tk-code-block>

      <h2 i18n>Inputs: data in</h2>
      <p i18n>
        <code>input()</code> declares a value the parent sets from its template. A default value
        makes the input optional: <code>input.optional("EUR")</code> holds <code>"EUR"</code> until the
        template sets it. Without a default, the input is required, and reading it before the
        template binds it throws. The template sets an input with <code>[name]="value"</code>, or
        with a plain attribute, <code>name="text"</code>, which gives a string.
      </p>
      <tk-code-block [code]="price"></tk-code-block>
      <tk-code-block [code]="usePrice"></tk-code-block>
      <p i18n>
        An input is read as a function, <code>amount()</code>, because it is a signal. The
        template reads it the same way.
      </p>

      <h2 i18n>Outputs: events out</h2>
      <p i18n>
        <code>output()</code> declares an event the component emits. The parent listens to it with
        <code>(name)="handler($event)"</code>, and <code>$event</code> is the value emitted.
      </p>
      <tk-code-block [code]="rating"></tk-code-block>
      <tk-code-block [code]="useRating"></tk-code-block>

      <h2 i18n>State: signals</h2>
      <p i18n>
        A component keeps its state in signals. The template reads a signal by calling it, and
        it updates when the signal changes. A method changes the signal, with
        <code>set</code> or <code>update</code>.
      </p>
      <tk-code-block [code]="counter"></tk-code-block>

      <h2 i18n>Services and providers</h2>
      <p i18n>
        A component reads a service with <code>inject()</code>, as a field. A service listed in the
        component's <code>providers</code> is made for each instance of the component, so two
        counters keep two counts. The example app's counter demo shows this, in the folder
        <code>src/examples/demos/counter</code>.
      </p>

      <h2 i18n>Testing</h2>
      <p i18n>
        The generated test creates the class, to check that it can be built. To test what the
        component renders, use <code>TestBed</code> from <code>@tinker/testing</code>, as the
        example app's tests do.
      </p>
      <tk-code-block [code]="test"></tk-code-block>
    </article>
  `,
  imports: [CodeBlock],
})
export class WritingAComponent {
  readonly generate = GENERATE;
  readonly generatedFiles = GENERATED_FILES;
  readonly greeting = GREETING;
  readonly useGreeting = USE_GREETING;
  readonly templateSyntax = TEMPLATE_SYNTAX;
  readonly templateFile = TEMPLATE_FILE;
  readonly cardHtml = CARD_HTML;
  readonly cardCss = CARD_CSS;
  readonly useCard = "<app-card title=\"Hello\"></app-card>";
  readonly price = PRICE;
  readonly usePrice = USE_PRICE;
  readonly rating = RATING;
  readonly useRating = USE_RATING;
  readonly counter = COUNTER;
  readonly test = TEST;
}
