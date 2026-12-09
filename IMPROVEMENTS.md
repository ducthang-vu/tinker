# Improvements to do

Known limitations, written down so they are not forgotten. Each entry says
what the problem is, why it matters, and what to do.

A package with its own file lists its gaps there:

- [`@tinker/functional`](packages/functional/IMPROVEMENTS.md): the functional library.
- [`@tinker/forms`](packages/forms/IMPROVEMENTS.md): forms.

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

### 1. The start-up gain of emitted trees is not measured on real devices

**Problem.** The start-up gain of emitted trees is measured in headless Chromium on one machine,
with simulated CPU slowdowns (1x, 4x, 6x) and a Fast 3G network (see `docs/compiler.md`). The
generated apps are synthetic, and the example app shows no gain.

**To do.** Measure on real low-end hardware, and on a real app of the size of the one the library
targets, before making trees the default for libraries. `npm run bench:startup` runs the simulated
measurements.
