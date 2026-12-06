// Chapter 5 of the guides: expressive templates. It starts with the simplest use, a branch that
// depends on a value, then covers matching, lists, names inside a template, calling functions,
// composing and piping them, and template variables. The samples are data, shown by CodeBlock,
// and each one was built and rendered in a generated app. The prose avoids the at sign before a
// keyword, since the template reads it as the start of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const IF_ELSE = [
  "@if (count() > 0) {",
  "  <p>Positive</p>",
  "} @else if (count() < 0) {",
  "  <p>Negative</p>",
  "} @else {",
  "  <p>Zero</p>",
  "}",
].join("\n");

const MATCH = [
  "@match status() {",
  "  @case \"loading\" | \"saving\" { <p>Working</p> }",
  "  @case \"failed\" { <p>Failed</p> }",
  "  @default { <p>Ready</p> }",
  "}",
  "",
  "@match count() {",
  "  @case 0..9 { <p>One digit</p> }",
  "  @case >= 10 { <p>Two digits or more</p> }",
  "  @default { <p>Below zero</p> }",
  "}",
  "",
  "@match response() {",
  "  @case { tag: \"ok\", value } when value > 2 { <p>Big result {{ value }}</p> }",
  "  @case { tag: \"ok\", value } { <p>Result {{ value }}</p> }",
  "  @case { tag: \"error\", message } { <p>Error: {{ message }}</p> }",
  "}",
].join("\n");

const LIST = [
  "@match todos() {",
  "  @case [] { <li>Nothing to do</li> }",
  "  @default {",
  "    @map todos(); let { id, title, done }; track id {",
  "      <li [class.done]=\"done\">",
  "        {{ $index + 1 }} of {{ $count }}: {{ title }}",
  "        @if ($first) { <em>first</em> }",
  "      </li>",
  "    }",
  "  }",
  "}",
].join("\n");

const LET = [
  "@let total = price() * 2;",
  "<p>Total {{ total }}, shown as {{ price() | formatPrice(\"EUR\") }}</p>",
].join("\n");

const FORMAT_PRICE = [
  "// src/format-price/format-price.ts, made with: tinker generate function format-price",
  "import { TemplateFunction, type TemplateFunctionContract } from \"@tinker/core\";",
  "",
  "@TemplateFunction(\"formatPrice\")",
  "export class FormatPriceFunction implements TemplateFunctionContract<[number, string], string> {",
  "  call(value: number, currency: string): string {",
  "    return `${value.toFixed(2)} ${currency}`;",
  "  }",
  "}",
].join("\n");

const FLOW = [
  "<p>{{ $flow(trim, shout)(name()) }}</p>",
  "// trim and shout are template functions, imported like formatPrice.",
  "// $flow applies trim first, then shout, to the same value.",
].join("\n");

const REFERENCE = [
  "<input #nameField value=\"Ada\" />",
  "<p>The field is an {{ nameField.tagName }}</p>",
].join("\n");

const APP_IMPORTS = [
  "import { FormatPriceFunction } from \"./format-price/format-price.ts\";",
  "import { ShoutFunction } from \"./shout/shout.ts\";",
  "import { TrimFunction } from \"./trim/trim.ts\";",
  "",
  "// the component lists the functions in its imports:",
  "imports: [FormatPriceFunction, ShoutFunction, TrimFunction],",
].join("\n");

@Component({
  selector: "tk-templates",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 5</p>
      <h1 i18n>Expressive templates</h1>
      <p class="lede" i18n>
        A template can choose what to show, repeat a block for each item, name a value, call a
        function, and refer to an element. Each form here reads close to what it shows. The first
        section is the simplest use: a branch that depends on a value.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        The if block shows the first branch whose condition is true. Its else branches cover the
        other cases. Only the branch shown is in the page: the others are not created.
      </p>
      <tk-code-block [code]="ifElse"></tk-code-block>

      <h2 i18n>Choosing between cases with match</h2>
      <p i18n>
        The match block tries its cases in order, and shows the first one whose pattern fits the
        value. A case can be a literal, a list of alternatives, a range, an object shape that also
        binds names, or a pattern with a guard after the word when. The default case is shown when
        no case fits:
      </p>
      <tk-code-block [code]="match"></tk-code-block>
      <p i18n>
        The example app's patterns demo shows the rest of the patterns: the negation, the presence
        test, the array patterns, and the Maybe and Either patterns.
      </p>

      <h2 i18n>Lists</h2>
      <p i18n>
        A list block repeats its markup for each item. Each row has the variables index, first,
        last and count, with no declaration. It takes a name for each item, or a destructuring
        pattern that names the fields. A track clause says which item is which, so a row keeps its
        element when the list changes. The list is often wrapped in a match block for its empty case:
      </p>
      <tk-code-block [code]="list"></tk-code-block>

      <h2 i18n>Names inside a template</h2>
      <p i18n>
        A let declaration names a value for the bindings after it. It is written once, so an
        expression with a cost is computed once for all of them:
      </p>
      <tk-code-block [code]="letDecl"></tk-code-block>

      <h2 i18n>Calling functions</h2>
      <p i18n>
        A template function is a class with a call method. The name it is given is what the
        template calls. A generator writes one, and the component lists it in its imports:
      </p>
      <tk-code-block [code]="formatPrice"></tk-code-block>
      <p i18n>
        The template calls it by name, with arguments that are expressions. Its result is
        remembered for the same arguments, so an expensive function is not run again for values
        it has already seen. A function sees only its arguments, so the template passes the values
        of signals in, as it does with <code>price()</code>.
      </p>

      <h2 i18n>Composing functions with flow</h2>
      <p i18n>
        The built-in function flow takes template functions and gives one function that applies
        them in order, from left to right. Pass the functions by their bare names, and call the
        result with the value:
      </p>
      <tk-code-block [code]="flow"></tk-code-block>

      <h2 i18n>Piping a value into a function</h2>
      <p i18n>
        A pipe gives the value on its left as the first argument of the function on its right. In
        the example above, <code>price() | formatPrice("EUR")</code> calls the function with the
        price and then the currency.
      </p>

      <h2 i18n>Template variables</h2>
      <p i18n>
        A hash sign with a name on an element declares a template variable for that element. Read
        it as the element, with its properties, such as <code>tagName</code>. A block can read a
        variable declared above it, but not one declared after it:
      </p>
      <tk-code-block [code]="reference"></tk-code-block>
      <p i18n>
        A directive or component on the element is reached in a different way: a hash sign with a
        name and an equals sign with the directive's export name, such as <code>#name="exportAs"</code>,
        gives the directive. The double hash sign gives the component on the element.
      </p>

      <h2 i18n>Keeping templates readable</h2>
      <p i18n>
        A template should say what it shows, not how it works out the value. Keep the logic in
        the component, as a computed signal, and use template functions for formatting. The
        template does not take arrow functions, so a filter goes in a computed signal in the
        component, not in the template.
      </p>
      <tk-code-block [code]="appImports"></tk-code-block>
    </article>
  `,
  imports: [CodeBlock],
})
export class Templates {
  readonly ifElse = IF_ELSE;
  readonly match = MATCH;
  readonly list = LIST;
  readonly letDecl = LET;
  readonly formatPrice = FORMAT_PRICE;
  readonly flow = FLOW;
  readonly reference = REFERENCE;
  readonly appImports = APP_IMPORTS;
}
