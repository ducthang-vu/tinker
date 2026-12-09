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

### 1. No helper bridges a callback or stream into a signal

**Problem.** Data from outside the signal graph (a socket message, a third-party callback, an
event source) reaches a view only once it is written to a signal, and the framework gives no
helper for that. Every app writes the same bridge by hand: subscribe, keep the value in a
`signal`, unsubscribe when the owner is destroyed.

**Why it matters.** The bridge is boilerplate, and it is easy to get wrong: a subscription that is
not released when the component is destroyed, or a value kept in a plain field, which the view
never sees (no signal is written, so no update runs).

**Why not a manual refresh.** A "refresh this view" call was considered and is not planned. Change
detection is driven only by signals by design (see `README.md`, and rule 1 of
`docs/control-flow.md`: a value is never mutated in place). A manual refresh would be a second way to
update a view, with its own tests and its own cost, to solve what a signal already solves.

**To do.** Add a small bridge in `signals` (or `di`, for the destroy hook), for example
`fromCallback(subscribe, initial)`, which returns a read-only signal and releases the subscription
when the injection context is destroyed. Document the pattern in the README for sockets and
third-party libraries. Keep the single update path: a bridge only writes signals.

## Templates (`packages/core/src/view/internal/template/`, `factories/template-builder.ts`)

### 1. A property of a custom element defined later is an error

**Problem.** A `[name]` binding on a plain element looks up the property when the element is built
(see `README.md`, the `[name]` bullet). A property that an element gains later, such as a custom
element defined after the template is built, is an error at build time, not a binding that waits
for it.

**To do.** Decide whether a template may name a custom element that is not defined yet. If it may,
bind a property that is missing at build time once the element is defined (`customElements.whenDefined`),
instead of throwing. If it may not, say so in the README and throw with the element's name.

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
