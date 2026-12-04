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

## Internationalisation (`packages/compiler/src/i18n`, `packages/i18n`)

### 1. Templates from a constant of another file are not extracted

**Problem.** A template given by a constant imported from another file is translated at build
time, but `tinker extract-i18n` reads only the constants of the same file, so its messages are
missing from the source catalog.

**To do.** Resolve the imported constant in `messagesOfSource` the way the build does (through the
host's `resolve`), and extract its messages.

### 2. A locale with no catalog builds with the source text, silently

**Problem.** When `i18n/messages.<locale>.xlf` does not exist, the build uses the source text and
gives no warning, so a locale can ship in the wrong language without anyone noticing.

**To do.** Warn once for each configured locale that has no catalog file. A strict mode (see 3)
would fail the build instead.

### 3. No strict mode for missing translations

**Problem.** A message with no translation in a locale's catalog warns, and the build goes on
with the source text. A build for release may need to fail instead.

**To do.** An option that makes a missing translation fail the build, set in `tinker.json`.

### 4. Only text is translated

**Problem.** Attributes (such as `title` or `alt`) cannot be marked, an element with a marked
text cannot contain other elements, and there are no plural or select forms (ICU messages).

**To do.** Mark attributes with `i18n-<attribute>`, as Angular does. Plural and select forms need a
message syntax, which is a design decision for the user.

### 5. Locale files are not created, and removed locales keep their files

**Problem.** Extraction creates only `i18n/messages.xlf` and updates the locale files that exist.
A new locale file is written by the developer, and the file of a locale removed from `tinker.json`
is never removed.

**To do.** Have extraction create a missing locale file for each configured locale, and report the
files of locales that are no longer configured.

### 6. Markers in templates that are not literals are not processed

**Problem.** A template that is a computed string, not a literal or a constant the compiler can
read, is not read by the compiler, so its `i18n` attributes stay in the output and its text is not translated.

**To do.** Report such a template at build time when it has an `i18n` attribute, and fail the build
under the strict mode in 3.
