# The template compiler

Templates are strings, parsed at runtime. The compiler, `@tinker/compiler`, checks
them at build time, so a template error stops the build instead of the first render.
It can also replace each template with its compiled tree, so the app skips parsing
at startup. Both are opt-in per build; the default only checks.

## The Vite plugin

```ts
// vite.config.ts
import { tinkerCompiler } from "@tinker/compiler";
import { standardDecorators } from "./decorators.ts"; // your decorator transform

export default {
  // The plugin reads the decorators, so it is listed before the decorator transform.
  plugins: [tinkerCompiler(), standardDecorators()],
};
```

The plugin checks each component's template in every `.ts` or `.tsx` file it
transforms. An error fails the build, and names the file, the component, and the
line and column inside the template:

```
clock.ts: <Clock>: Missing a name at the end (...), at line 1, column 4 of the template
```

Options:

| Option | Default | What it does |
|---|---|---|
| `emit` | `false` | Replace each compiled template with its tree. Costs bundle size: see [The cost of `emit`](#the-cost-of-emit). |
| `dev` | Vite's development mode | Whether the app runs in development mode: apps read it as the `DEV_MODE` token (`inject(DEV_MODE)`). The build defines `globalThis.__TINKER_DEV__`; without the plugin, `DEV_MODE` is `false`. The build also defines `globalThis.__TINKER_BASE__`, Vite's base: in development, the router warns when the page's `<base>` does not give that folder. |

## What is checked, and what is skipped

A component is checked when its template, its `imports` list, and each imported
directive's selector can be read:

- a string literal, or a template literal with no `${}`;
- a `const` that is a string literal, or built from such constants with `+` and template
  literals with `${}`. A constant may be built from constants of the same file, or of a
  file it imports from, through as many imports as it takes. A constant that depends on
  itself has no text.

Anything else (a value computed at run time, a `let`, a number) is skipped, with a
warning: the component keeps its template string, and is compiled when the app runs.
A call is not followed, even one that always returns the same string: nothing can check
that a function is pure, so its result is not known at build time.

## A component's template and CSS files

A component can name its template and its stylesheet as files, instead of writing
`template` and `styles` inline:

```ts
@Component({
  selector: "tk-notice",
  templateUrl: "./notice.html",
  styleUrls: ["./notice.css", "./notice-colors.css"],
})
export class Notice {}
```

Each path is relative to the source file. The plugin reads each file and puts it in
place of its property:

- `styleUrls`: the files' text becomes `styles`, so the CSS is scoped exactly as inline
  `styles` are. It takes a list, one file or more: the files are joined in the order listed.
- `templateUrl`: the file's text becomes `template`. The file is checked as a template
  is, and its errors are reported against it. With `emit`, the compiled tree replaces it,
  as for an inline template.

Both happen with or without `emit`, because a component needs its template and CSS at
run time. The plugin watches the files: an edit rebuilds the component that reads them.

- **Keep the files in the component's folder**: `notice/notice.ts`, `notice/notice.html`
  and `notice/notice.css`, one folder per component. See `examples/basics/src/examples/demos/notice`.
- `styleUrls` must be a list: a string fails the build. `templateUrl` takes one string.
  A missing file fails the build and names the file.
- An inline option and its file together (`template` with `templateUrl`, `styles` with
  `styleUrls`) fail the build: give one of them.
- A file option that is not a string literal is skipped with a warning, as a template is.
- Without the plugin, `@Component` throws, since nothing would read the files.
- `tinker-compile` inlines the files too, so a built library needs neither file.

## The commands

Both read a library's files from disk, without Vite. They follow three kinds of
import, each read as TypeScript source:

- relative imports (`./card.ts`);
- path aliases of the nearest `tsconfig.json`, with `*` as in TypeScript;
- packages, through their `development` export when that is a `.ts` file. A package
  that ships only built JavaScript is not followed: its decorators are compiled away.

### `tinker-check`

```bash
tinker-check <file.ts>...
```

Checks each file and changes nothing. It exits with 1 when a template does not compile.

### `tinker-compile`

```bash
tinker-compile --out <dir> [--package <package.json>] [--emit] <file.ts>...
```

Writes each file into `<dir>`, at its path relative to the working directory:

- Without `--emit`, the file keeps its template strings. Each template is still checked.
- With `--emit`, each compiled template is replaced by its tree.
- The output is TypeScript. The library's own build compiles it, decorators included.
- `--package` names the library's manifest (default `package.json`). The command fails,
  and writes nothing, when the manifest does not declare `@tinker/functional` and
  `@tinker/core`, because the compiled files import them.
- A file that does not compile is reported, and nothing is written for it. A file outside
  the working directory is an error.

### `tinker-types`

```bash
tinker-types [--check] [--tsc <command>] <path>...
```

Writes a type-check file next to each source file that has an exported component with
a checkable template: `page.ts` gets `page.template-check.ts`. The file has one function
per component, `check_<Name>($c: <Name>)`, whose body is the template's expressions as
TypeScript, so `tsc` reports a wrong argument type, or a call of a field that is not a
function. The files are git-ignored and rewritten each run.

The checks of each element, text or block follow a comment that says where it is in the
template: `// page.ts:12:5 <tk-child>` for a template written as a literal in `page.ts` (a
string with no escapes, or a template literal), and `// line 3, column 5 of the template` for
one written with escapes such as `\n`.

With `--check`, it then runs `tsc --noEmit` and prints its errors. An error in a check file is
printed at the place of the node it checks, so it reads as an error in the template:

```
src/page.ts:12:5: error TS2339: Property 'nme' does not exist on type 'User'. (template of Page, <p>)
```

Other errors are printed as `tsc` gives them, and the exit code is `tsc`'s. `--tsc` names
another TypeScript compiler to run: the root `npm run typecheck` runs
`tinker-types --check --tsc "node node_modules/typescript7/bin/tsc" packages examples`, and an
app made by `tinker new` runs `tinker-types --check src`.

- A component whose class is not exported gets a warning and no file.
- A template that does not compile, a computed template, or a `templateUrl` is not checked.
- Interpolations: each `{{ }}` of a text must not be a function. `{{ count }}`, a signal that is
  not called, would show the function's source: it is a type error that says to call it.
- `@map`: the list must be an array, and each name its `let` binds is typed from the
  list's items. `let todo` is an item, `let { id }` its `id` field, `let [first, ...rest]`
  its first item and the rest. A field the items do not have, or an index past a tuple's
  end, is a type error, as the run time would throw. `some(x)`, `ok(x)` and `error(x)` type
  `x` as the value of a `Maybe`'s `Some`, or of an `Either`'s `Right` or `Left`; a name
  of an alternative (`ok(v) | error(v)`) is the union of its types in the options; a regex
  group is `string | undefined`. The `track` expression is checked in the row's scope, and
  `track { id }` checks that the items have `id`.
- `@case`: each name a case binds is typed from the subject, narrowed by the case's
  pattern as the run time matches it. A literal field picks the cases of a union that have
  it (`@case { kind: "circle", radius }` reads `radius` on the circle), a `typeof` test
  (`number`) its type, `present` drops `null` and `undefined`, and an object pattern keeps
  the cases that have every key it reads and none of its `absent` keys. The guard is
  checked with those names. A field the narrowed cases do not have is a type error.
- `@let`: a name is typed as its value; the names of a pattern (`@let { name } = user();`) are
  typed as a `@case`'s, from the value's type, with `undefined` added when the pattern may not
  match it.
- `@match` with a subject and no `@default`: its cases must cover the subject's type; what
  they leave is a type error, `Type '…' does not satisfy the constraint 'never'`, naming
  the values no case matches. The rules are in
  [control-flow.md](control-flow.md#exhaustiveness).
- Property bindings: `[value]="name()"` on an element of a tag the DOM types checks the value
  against the property (`string` for an `<input>`'s `value`), found ignoring case as the
  run time finds it; a trusted value (`TrustedHtml`, `TrustedStyle`, `TrustedUrl`) is taken
  for any property, as the sanitizer takes it. A property the element does not have is a
  type error: `<input> has no input or property 'nope'`. On a component's element, a binding
  that is none of its inputs is checked as a property of `HTMLElement`, so `[hidden]` compiles
  and `[sizze]` is an error. A custom element that no imported component renders keeps its
  properties untyped.
- Input bindings: `[size]="n()"` on a directive's or component's input checks the value
  against the input's type (`InputValue` of the input, read through the instance). A plain
  attribute (`size="3"`) is a string and is not checked.
- Required inputs: each `input()` of a directive or component on an element (not
  `input.optional`) must be bound there, by `[size]`, `[(size)]`, `[owner.size]` with its own
  selector, or a plain `size="…"` attribute. One left unbound is a type error naming the element,
  the class and the input, as the run time would throw when the input is read. A required
  `model()` is not checked. The value is narrowed in the
  branch of an `@if`, and of a `@match` case with a `truthy`, `falsy`, or `present` pattern,
  so `@if (name === undefined) { … } @else { [size]="name" }` checks the else branch against
  the narrowed type. A `when` guard narrows too: its case's body is an `if` on the guard, so
  `@case _ when name !== undefined { … }` reads `name` narrowed. A guarded case's default is
  not narrowed, as its guard may fail.
- Two-way bindings: `[(value)]="name"` checks that `name` is a writable signal (it has
  `set`), and its value against the input or property, as `[value]="name()"`.
- References: `#name` is its element (`HTMLInputElement` for an `<input>`, `HTMLElement`
  for a tag the DOM does not type), `##name` the element's component, and
  `#name="exportAs"` the directive or component with that exportAs.
- Handlers are checked as calls, with `$event` typed. When a directive or the component on
  the element has an output of that name (or a model whose `<name>Change` it is), `$event`
  is its value; otherwise it is the DOM event (`PointerEvent` for `click`, `Event` for one
  the DOM does not type). On an element with directives or a component, a name that is none
  of their outputs (or members) and no DOM event of `HTMLElementEventMap` is a type error, such
  as a misspelt output: `<tk-child> has no output 'pickedd', and 'pickedd' is not a DOM event`.
  An element with neither takes any name, since code may dispatch custom events on it. `(owner.name)` reads only that owner's output, or the DOM event
  it falls back to. At run time both the output and a DOM event of that name call the
  handler; the check takes the output's value.
- A directive declared in the component's file and not exported cannot be imported by the
  check: references to it and `$event` on its element are `any`, with a warning. Of a
  directive whose base classes cannot be read, only its own outputs are known: `$event` of
  another name on its element is `any`.
- `let-` names: the component that declares a template types its names with a static member
  named after the template, declared with `declare` so that it emits nothing:

  ```ts
  class TodoRows {
    declare static row: { readonly item: Todo };
  }
  ```

  Each name of `<template #row let-item>` is then typed from that member, wherever the template
  is rendered, and each outlet's `context` (`<tk-container [outlet]="row" [context]="{ item: todo }">`)
  is checked against it. Without the member, each name is typed from the contexts of the outlets
  of the same template (the union, when there are several), and a context without the name is a
  type error, as the run time throws. When the template is read anywhere else (passed to an input,
  used in an expression), queried by the component's code (`query.optional("row")`), or rendered by an
  outlet inside its own body, and it has no such member, its names are `any`.

`examples/library` is a sample library built this way (`--emit`), with its
`package.json` and `tsconfig.build.json` as a reference.

## The build settings: `tinkerConfig()`

`tinkerConfig()` gives the build settings of a Tinker app, as one call: its `plugins` (the
compile step with `emit: true`, the standard decorators step, and the `<base>` element) and its
`aliases` (the workspace packages, read from their source). `tinker new` writes the app's
`vite.config.ts` from it:

```ts
import { tinkerConfig } from "@tinker/compiler";

const config = tinkerConfig();

export default {
  plugins: [...config.plugins],
  resolve: { alias: [...config.aliases] },
};
```

The app does not name the build tool. `tinker dev` and `tinker build` (see `docs/cli.md`) run it,
through `@tinker/cli`.

The aliases read the `packages/` folder of this repository, so the preset works for an app
inside the monorepo, as a workspace package. An app outside it needs the packages installed,
and gets no aliases from the preset.

## The cost of `emit`

An emitted tree makes the bundle larger, but by much less than its size before gzip would
suggest, and the start-up time gain depends on how large the app is and how slow its CPU is.
Measured by `npm run bench:startup` (`scripts/startup-bench.mjs`) in headless Chromium on one
4-core machine. Each row is 30 loads of each build, alternating, each in a fresh browser context.
The time is from navigation start until the app's ready elements are rendered.

`basics` is the example app. `large-50` and `large-200` are generated apps of 50 and 200 widget
components, each with a signal, an `@if`, an `@map` and a click, so the gain can be compared
across sizes. The harness fails a run whose two builds render different numbers of elements.

**Bundle** (JavaScript and CSS, raw and gzipped):

| App | Strings | Trees | Trees, extra gzip |
|---|---|---|---|
| `basics` | 1,120,956 / 178,309 B | 1,162,033 / 180,880 B | 2,571 B |
| `large-50` | 439,353 / 61,536 B | 641,720 / 63,468 B | 1,932 B |
| `large-200` | 1,040,203 / 74,810 B | 1,847,420 / 81,226 B | 6,416 B |

**Start-up time** (median, with the 90th percentile in brackets):

| App | CPU slowdown | Strings | Trees | Gain |
|---|---|---|---|---|
| `basics` | 1x | 103.8 ms (114.6) | 100.5 ms (110.6) | 3.1 % |
| `basics` | 4x | 372.3 ms (406.8) | 379.3 ms (419.1) | -1.9 % |
| `basics` | 6x | 562.6 ms (685.6) | 570.6 ms (640.7) | -1.4 % |
| `large-50` | 1x | 108.8 ms (123.0) | 87.2 ms (96.5) | 19.9 % |
| `large-50` | 4x | 412.8 ms (479.8) | 291.1 ms (331.4) | 29.5 % |
| `large-50` | 6x | 620.4 ms (683.3) | 408.8 ms (471.6) | 34.1 % |
| `large-200` | 1x | 219.3 ms (235.2) | 184.8 ms (199.5) | 15.8 % |
| `large-200` | 4x | 915.4 ms (1006.9) | 644.0 ms (692.0) | 29.7 % |
| `large-200` | 6x | 1451.9 ms (1631.7) | 980.0 ms (1062.4) | 32.5 % |

**Fast 3G network** (1x CPU; latency 562.5 ms, 200 KB/s down), the transfer is gzipped as a host
serves it:

| App | Strings | Trees | Gain (95 % interval) |
|---|---|---|---|
| `basics` | 1600.3 ms | 1602.5 ms | -0.1 % (-0.5 to 0.1) |
| `large-50` | 1536.0 ms | 1519.5 ms | 1.1 % (0.6 to 1.5) |
| `large-200` | 1733.8 ms | 1701.4 ms | 1.9 % (1.4 to 2.6) |

What these show:

- The example app shows no gain that can be told from noise at any CPU slowdown: its 95 %
  intervals span zero, so these numbers neither support nor rule out a gain for it. The earlier
  single-app measurement (47 ms against 39 ms) was taken on another setup, with a smaller app, so
  it is not comparable with these numbers.
- The generated apps gain about 16 to 20 % at normal speed, and about 30 % when the CPU is 4 to
  6 times slower. Parsing and building the trees costs more on a slow CPU, which is where the
  emitted trees save the most.
- On Fast 3G the download dominates, and the trees' extra 2 to 6 KB gzipped costs little. The
  trees are still a small but consistent gain for the generated apps, about 1 to 2 %, where the
  interval excludes zero. For the example app the interval spans zero, so no gain is shown.
- These are simulated slowdowns on one machine. They are not measurements on real low-end
  devices, and the generated apps are synthetic.

The default is the same: `tinkerCompiler()` checks only, and `tinkerConfig()` emits the trees.
Each build chooses: `--emit` writes the trees, and without it the output keeps the template strings.
A library's consumers pay the bundle size, so these numbers do not decide the default for libraries
on their own.

## Errors

Elements named `tk-…` are Tinker's: a `<tk-card>` that no component or directive the component
imports matches (other than `<tk-container>`) stops the build, since it would render empty. It
names the element and says to add its class to `imports`. Other custom elements, such as a
third-party `<my-widget>`, are left alone.

Every syntax error in a template is reported, not only the first. A problem inside a
text, an element, or a block is located at the innermost one. Block errors, such as an
`@else` with no `@if`, are located too.

## Limits

The known limits, and what would close each, are in the [issue tracker](https://github.com/ducthang-vu/tinker/issues).
