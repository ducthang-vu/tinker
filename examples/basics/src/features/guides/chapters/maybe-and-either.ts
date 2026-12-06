// Chapter 10 of the guides: values that may be missing or fail. It starts with the simplest use, a
// lookup that may find nothing, shown with a match block. Then it covers Either for an operation
// that may fail, steps that run on the success path, reading a value in code, and composing
// functions with pipe and flow. The samples are data, shown by CodeBlock, and each one was run in a
// generated app and checked in a browser. The prose avoids the at sign before a keyword, since the
// template reads it as the start of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const ADD_FUNCTIONAL = [
  "// package.json, in the app's dependencies, next to @tinker/core:",
  "\"@tinker/functional\": \"*\"",
  "",
  "// then, in the app's folder:",
  "npm install",
].join("\n");

const LOOKUP = [
  "import { Component, computed, signal } from \"@tinker/core\";",
  "import {",
  "  fromNullable,",
  "  getOrElse,",
  "  map,",
  "  None,",
  "  type Maybe,",
  "} from \"@tinker/functional\";",
  "",
  "const USERS = new Map<number, { readonly name: string }>([[1, { name: \"Ada\" }]]);",
  "",
  "@Component({",
  "  selector: \"app-lookup\",",
  "  template: `",
  "    @match found() {",
  "      @case some(name) { <p i18n>Hello, {{ name }}</p> }",
  "      @case none { <p i18n>Who is that?</p> }",
  "    }",
  "    <p i18n>Greeting: {{ greeting() }}</p>",
  "    <button (click)=\"lookup(1)\">Look up 1</button>",
  "    <button (click)=\"lookup(2)\">Look up 2</button>",
  "  `,",
  "})",
  "export class LookupComponent {",
  "  readonly found = signal<Maybe<string>>(None.of());",
  "",
  "  // getOrElse reads a Maybe, with a fallback for the case of none.",
  "  readonly greeting = computed(() =>",
  "    getOrElse(map(this.found(), (name) => `Hi ${name}`), \"nobody\"),",
  "  );",
  "",
  "  lookup(id: number): void {",
  "    // fromNullable turns a value that may be undefined into a Maybe.",
  "    this.found.set(map(fromNullable(USERS.get(id)), (user) => user.name));",
  "  }",
  "}",
].join("\n");

const EITHER = [
  "import { Left, Right, type Either } from \"@tinker/functional\";",
  "",
  "export const parseId = (text: string): Either<number, string> =>",
  "  /^\\d+$/.test(text) ? Right.of(Number(text)) : Left.of(\"not a number\");",
].join("\n");

const EITHER_TEMPLATE = [
  "@match parsed() {",
  "  @case ok(id) { <p>Id {{ id }}</p> }",
  "  @case error(why) { <p>Error: {{ why }}</p> }",
  "}",
].join("\n");

const CHAIN = [
  "import { flatMap, Left, mapLeft, match, Right } from \"@tinker/functional\";",
  "",
  "readonly parsed = signal<Either<number, string>>(Right.of(0));",
  "",
  "// flatMap runs its step only on a Right; a Left passes through unchanged.",
  "parse(text: string): void {",
  "  this.parsed.set(",
  "    flatMap(parseId(text), (id) => (id > 0 ? Right.of(id) : Left.of(\"must be positive\"))),",
  "  );",
  "}",
  "",
  "// match reads both cases in code, and mapLeft changes the error before it is read.",
  "readonly problem = computed(() =>",
  "  match(mapLeft(this.parsed(), (why) => `input: ${why}`), {",
  "    Left: (why) => why,",
  "    Right: () => \"none\",",
  "  }),",
  ");",
].join("\n");

const COMPOSE = [
  "import { computed, signal } from \"@tinker/core\";",
  "import { flow, pipe } from \"@tinker/functional\";",
  "",
  "const trim = (text: string): string => text.trim();",
  "const shout = (text: string): string => `${text.toUpperCase()}!`;",
  "const shoutTrimmed = flow(trim, shout);",
  "",
  "export class TextComponent {",
  "  readonly raw = signal(\"  ada  \");",
  "  // pipe passes the value through each function, from left to right.",
  "  readonly piped = computed(() => pipe(this.raw(), trim, shout));",
  "  // flow builds the same chain as a function, which can be reused.",
  "  readonly flowed = computed(() => shoutTrimmed(this.raw()));",
  "}",
].join("\n");

@Component({
  selector: "tk-maybe-and-either",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 10</p>
      <h1 i18n>Values that may be missing or fail</h1>
      <p class="lede" i18n>
        A lookup may find nothing, and an operation may fail. The functional package gives each
        case a type, so the code must say what happens in each one. Maybe is for a value that may be
        missing, and Either is for a value that may be an error. The first section is the simplest
        use: a lookup shown in a match block.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        The functional package is a package of its own. A generated app does not list it, so add it
        to the app's dependencies, and install again. In this repository, do this in the app inside
        <code>examples/</code>, as chapter 1 describes:
      </p>
      <tk-code-block [code]="addFunctional"></tk-code-block>
      <p i18n>
        A lookup that may find nothing returns a Maybe. It is a Some holding the value, or a None.
        The template shows each case with a pattern: some binds the value, and none matches the
        absence. Here the component looks a user up, and the page shows the name, or a question:
      </p>
      <tk-code-block [code]="lookup"></tk-code-block>
      <p i18n>
        The greeting is read in code with <code>getOrElse</code>, which gives the value of a Maybe,
        or the fallback when it is a None. <code>map</code> changes the value inside a Maybe without
        opening it, so a None stays a None.
      </p>

      <h2 i18n>An operation that may fail</h2>
      <p i18n>
        An Either is a Right holding the success, or a Left holding the error. A function that may
        fail returns one, rather than throwing. The template matches the two cases with the patterns
        ok and error:
      </p>
      <tk-code-block [code]="either"></tk-code-block>
      <tk-code-block [code]="eitherTemplate"></tk-code-block>

      <h2 i18n>Steps on the success path</h2>
      <p i18n>
        <code>flatMap</code> runs its step only on a Right, and passes a Left through unchanged. So a
        chain of steps reads as the success path, and the first failure ends it. <code>mapLeft</code>
        changes the error, and <code>match</code> reads a value in code, with a function for each case:
      </p>
      <tk-code-block [code]="chain"></tk-code-block>
      <p i18n>
        The package reads a Maybe or an Either only with <code>match</code>, or with <code>use</code>
        for effects, so every case is handled. The template's patterns read them in the same way.
      </p>

      <h2 i18n>Composing functions</h2>
      <p i18n>
        <code>pipe</code> passes a value through functions, from left to right, and returns the last
        result. <code>flow</code> builds the same chain as a function, which can be named and reused:
      </p>
      <tk-code-block [code]="compose"></tk-code-block>
      <p i18n>
        Both give the same result for the same input. Use pipe for a one-off chain, and flow when the
        chain is used more than once.
      </p>

      <h2 i18n>Where the rest is</h2>
      <p i18n>
        The package also has optics, which read and write one part of a value without changing the
        rest. Its README describes them, with the laws they follow. Tasks and streams, which deliver
        values later, are in the next chapter.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class MaybeAndEither {
  readonly addFunctional = ADD_FUNCTIONAL;
  readonly lookup = LOOKUP;
  readonly either = EITHER;
  readonly eitherTemplate = EITHER_TEMPLATE;
  readonly chain = CHAIN;
  readonly compose = COMPOSE;
}
