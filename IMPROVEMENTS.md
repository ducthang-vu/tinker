# Improvements to do

Known limitations, written down so they are not forgotten. Each entry says
what the problem is, why it matters, and what to do.

A package with its own file lists its gaps there:

- [`@tinker/functional`](packages/functional/IMPROVEMENTS.md): the functional library.
- [`@tinker/forms`](packages/forms/IMPROVEMENTS.md): forms.

## Change detection (`packages/core/src/view/internal/runtime/change-detection.ts`, its schedulers)

A change detection cycle runs on the next animation frame or timer, whichever comes first:
every signal write made in the same task (an event handler, a fetch callback, and the code after
an `await` that resolves in it) leads to one cycle, before the browser paints. The cost of this
policy is not measured yet, so the gaps below are the ones known today.

### 1. A view cannot be refreshed by its author

**Problem.** A plain field changed by code outside the signal graph (a library callback, an
in-place mutation of a plain object, a socket message) updates nothing: the view's watch runs only
when a signal it read changed. There is no public way to say "refresh this view". Scheduling the
view's watch by hand does nothing either: `Watch.run()` returns early when no recorded dependency
changed (`runOnce`), and the watch's `dirty` flag is private. Angular's `watch` behaves the same way
(its `run` checks `consumerPollProducersForChange` after the first run), so an Angular-style
`markForCheck` cannot be copied as is.

**To do.** Split each view's update in two, in `component-factory.ts` and `embedded-view-factory.ts`:

- `dependencies()` reads every signal the view's bindings use, and returns the values. It is the
  only code that reads signals, so the watch records exactly the reads that matter.
- `writeTemplate(...args)` takes plain values and writes the DOM (rule 6: only changed values). It
  reads no signals, so it can be called from anywhere without changing the recorded dependencies.

The watch becomes `watch(() => writeTemplate(...dependencies()), scheduler)`. A refresh from
outside is then `writeTemplate(...dependencies())`, and it needs no check signal and no change to
`Watch`. Before this, check two things:

- `dependencies()` must read the same signals on every run. A read made only under a condition
  inside it is tracked only when the condition holds, which is the stale-dependency problem.
- A structural binding (`@if`, `@map`) creates child views in its write, and a child's reads come
  after that write. So the split applies per view: each child has its own `dependencies()` and
  `writeTemplate`, run by its own watch. The evaluation order of the bindings must stay the same.

On top of the split, one author-facing API with two methods, both on the view's own handle:

- `scheduleForNextTick()` queues a `Runnable` that calls `writeTemplate(...dependencies())`, through
  the view scheduler. It keeps the parent-first order and the single tick.
- `detectChangesNow()` runs the same expression at once. For the subtree it recurses over the view's
  children, pre-order (parent before children), so a child's `dependencies()` sees the values its
  parent just wrote. Its cost is that it reads every view below, even when nothing changed there.
  Rule 6 keeps the DOM writes down.

Both are a second way to write a view, so they need tests showing that the watch's own runs and
the manual ones agree on the DOM, and that a manual run with no change writes nothing.

## The engine's entry points (`packages/core/src/view/internal/engine.ts`, `packages/core/src/view/internal/factories/component-factory.ts`)

### 1. The component factory still takes the parent's host bindings and projected content

**Problem.** The parent context still carries `adoptHostBindings`, which hands the child's host
bindings back to the parent's watch, and the projected content and content queries. Those
describe the parent's template, not how to build the component.

**To do.** Move the host bindings and the projection out of the factory the same way, or
document them as the parent-to-child contract that the factory must hold.

### 2. Make the root path consistent with the container

**Problem.** Bootstrap renders into an existing element, which a container
(which inserts a new element before its anchor) cannot do. So the root is a
separate path, and it is the only one that does not use a container.

**To do.** Decide whether a root component should be a container anchored at
its host, with a placement mode that does not insert. If not, document the
root as the one case that renders into an existing element.

## Templates (`packages/core/src/view/internal/template/`, `factories/template-builder.ts`)

### 1. Property bindings on plain elements: gaps

- **The property is looked up when the element is built.** A property that an element
  gains later (a custom element defined after the template is built) is an error at
  build time, not a binding that waits for it.
- **Reflected properties follow their attribute.** Setting `disabled` changes the
  attribute too, because the browser reflects it. Nothing here guards that.
- **A refused value is set to `""`.** `[href]` to `javascript:` and `[innerHTML]` without
  a `TrustedHtml` are set to `""` (see `docs/sanitization.md`, G), so the property is
  written, not left as it was.

## Developer mode (`packages/core/src/view/internal/`, `packages/core/src/view/bootstrap.ts`)

### 1. A signal's development warning has no callback

**Problem.** Development warnings go to `bootstrap`'s `onWarning`, except the one for a signal set
to the object it already holds. A signal has no injector, so it cannot read the `DEV_WARNING`
token, and that warning still goes to `console.warn`.

**To do.** Give the signal layer a hook the engine sets when the app starts (a module-level sink,
restored when the app is destroyed), or move the check to the place that calls `set` with an
injector.

## Inputs: options (`packages/core/src/view/internal/authoring/input.ts`, `input-adapters.ts`)

### 1. A single argument is taken as options when it has a `name` or `adapter` key

**Problem.** `input(value)` treats an object default that has a `name` or `adapter` key
as options. Such a default must be written `input(value, {})`. The rule is simple but
guessed from the keys, not from the type.

**To do.** Use a marker that cannot clash with a value, such as an `InputOptions` class
instance built by a helper (`inputOptions({ … })`), or accept only the two-argument form
for object defaults.

### 2. Adapters apply to plain attributes only

**Problem.** `[size]="n()"` sets the input as the expression gives it, so a binding of the
wrong type is not converted, and a string bound to a number input is not caught.

**To do.** Nothing yet: this matches Angular's split between attributes and bindings. If
type errors at bind time are wanted, check the value against the input's adapter, or
add a dev-mode check next to the other development warnings.

## Build-time template compiler (`packages/compiler`)

The plugin compiles each component's literal template into the expression that
rebuilds its tree, and checks that it compiles. Its limits:

### 1. The start-up gain of emitted trees is measured for one app

**Problem.** The start-up time and bundle size of emitted trees were measured on the example
app only, in one headless browser on one machine.

**To do.** Measure on a larger app and on slower hardware before making trees the default
for libraries, since a library's consumers pay the bundle size, not the build.

## Focus (`packages/core/src/focus/`)

### 1. No focus on the focus of an Optional

**Problem.** `focus` takes a `Signal<S>`. The focus of an Optional is a `FocusedSignal<A>`, which
reads a `Maybe<A>`, so it cannot be focused further: `focus(focus(order, line2), qty)` does not
type check.

**To do.** Compose the optics first (`focus(order, compose(line2, qty))`), which works today. If a
focus of a `FocusedSignal` is wanted, add an overload that composes its Optional with the new optic.

### 2. Parts compare with `Object.is`

**Problem.** The focus of a Lens or an Iso notifies when the part is a new object, even if it is
equal by content: an Iso that builds a new object in `to` notifies on every change of the source.

**To do.** Add an `equal` option to `focus`, as `computed` has, if such optics turn out common.

## Names in templates at build time (`packages/compiler/src/plugin.ts`, `packages/core/src/view/internal/template/template-names.ts`)

### 1. Some `let-` names of a `<template>` are typed `any`

**Problem.** `tinker-types` types the `let-` names of a template that only outlets of the same template render, from their contexts. When the template is read anywhere else (passed to an input, used in an expression), queried by the component's code, or rendered by an outlet in its own body, the contexts it may get are not known, and its names are `any`.

**To do.** Let a template declare the type of its context, so its names are typed wherever it is rendered, and each outlet's `context` is checked against it.

## HTTP testing (`packages/http/src/testing.ts`)

### 1. Every request is answered by hand

**Problem.** The in-memory transport keeps each request pending until the test answers it. A test
whose app sends many requests, or the same request again, answers each one, and there is no way
to say once what a URL answers. `expectOne` matches a URL exactly (with its query) or a predicate:
there is no `expectNone`, and no matcher for the verb or the body.

**To do.** If tests need it, add answers set up front on `MemoryTransport` (a URL or predicate and
its response, used for each matching request), and `expectNone`. Neither changes the current API.

## Internationalisation (`packages/cli`, `examples/basics`, `.github/workflows/gh-pages.yml`)

### 1. `TINKER_BASE` is read by the Vite config, not by the CLI

**Problem.** `tinker build` passes no base to Vite unless `--base` is given, so the `TINKER_BASE`
variable that the example's `vite.config.ts` reads is ignored, and the assets point at `/`. The
Pages workflow therefore passes `--base` itself.

**To do.** Make the CLI read `TINKER_BASE` when `--base` is absent, or make it fail when the
variable is set and `--base` is not.

### 2. `tinker dev` does not set the locale

**Problem.** The CLI sets `__TINKER_LOCALE__` only for builds. In dev, `LOCALE_ID` falls back to the
browser's language, so a page can show Italian in dev while the root build is English.

**To do.** Define the source locale in `serveApp`, as the builds do.

### 3. The example app repeats the locales of `tinker.json`

**Problem.** The language switcher's list (`locale-switcher.ts`) copies the locales of
`tinker.json`, which the app cannot read. A locale added to one and not the other is not reported.

**To do.** Have the CLI expose the configured locales to the app, as a define, and read that list.

### 4. The `tinker` command is not linked in the workspace

**Problem.** `npm install` does not put the CLI's `tinker` binary in `node_modules/.bin`, so the app
scripts call it by path (`node ../../packages/cli/dist/tinker.js`).

**To do.** Link the CLI's bin in the workspace, and use the command name in the scripts.

### 5. A deep link to an Italian page shows the English not-found page on a fresh load

**Problem.** GitHub Pages serves one `404.html` for the whole site, and it is the English build. A
URL such as `/it/guides` that is not a file gets that page, so the app routes it in English. The
Italian root, and in-app navigation, work.

**To do.** Choose a fallback the host can serve per locale: hash routing for the example, or
prerendered pages for each route, so that a deep link loads its own locale's page.

### 6. `npm run lint` rewrites a generated file

**Problem.** The `prelint` script regenerates `examples/basics/src/features/apidoc/api-reference.json`
as a side effect, so a lint run can change the tree.

**To do.** Generate the API reference in the test and build steps only, or check it in `--check`
mode in lint.

### 7. The example's home cards are not translated, and the API reference is in English

**Problem.** The five demo cards on the home page (counter, clock, todos, patterns, notice) are
not marked, so they stay in English in the Italian build. Their templates show Tinker's template
forms, and some labels come from code, such as `last change: +1`, so marking them changes what
they teach. The API reference is generated from the English TSDoc, so it is English in every build.

**To do.** Mark the demo labels and headings and translate them, keeping the template forms the
demos show. The API reference stays in English for now, by decision: translating the TSDoc is a
large job, and the page does not yet say that it is in English.
