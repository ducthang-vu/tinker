# Improvements to do in `@tinker/forms`

Known limitations of the forms package, written down so they are not forgotten. Each entry says
what the problem is, why it matters, and what to do. The gaps of the rest of the repository are in
the [root IMPROVEMENTS.md](../../IMPROVEMENTS.md).

## The form (`src/lib/form.ts`)

### 1. No validation

**Problem.** A node has a value and a disabled state, and nothing else: no errors, no valid or
pending status, and no `submit` that refuses an invalid model.

**To do.** Add validators as rules (`required(p.name)`, `validate(p.period, rule)`), each giving a
`Maybe` of an error. A rule on a record's node checks its fields together, and its errors can be
shown on one field (`reportOn`). Then `status`, `valid`, `invalid`, `errors`, and `submit`
returning an `Either`. Disabled nodes are left out of the check.

### 2. No touched or dirty state

**Problem.** A node does not know whether it was blurred, or whether its value differs from the
one the form started with.

**To do.** Store `touched` per node, set by the `[field]` directive on blur. Compute `dirty` by
comparing the value with a baseline taken when the form is made, which `reset(form, value?)` moves.

### 3. No `[field]` directive

**Problem.** Nothing binds a node to an input: the app writes `[value]` and `(input)` by hand.

**To do.** A `[field]="f.email"` directive that writes the value to the element, listens to
`input` and `change`, and binds `disabled`. Each kind of control (text, number, checkbox, select)
is a strategy provided through an injection token, and a component with a `value = model()` is
bound through its model.

### 4. No nodes for the items of a list

**Problem.** A list is one field holding the whole list: its items have no nodes, so an item
cannot be disabled, or bound to its own input.

**To do.** Give a list's node its items as nodes, keyed by a `track(p.lines, (line) => line.id)`
rule so a node follows its item when the list is reordered, and by the index without one.

### 5. Rules are fixed when the form is made

**Problem.** `form(model, rules)` reads the rules once. A rule cannot be added or removed later,
though its condition can read any signal.

**To do.** Nothing yet: a condition that reads a signal covers the cases seen so far.

### 6. A key named `then` has no node

**Problem.** A node is callable, so a node under `then` would make the tree a thenable, and
`await` would call it. The tree has no node for `then`.

**To do.** Nothing, unless a model needs such a key: then reach it through `focus(model, path)`.
