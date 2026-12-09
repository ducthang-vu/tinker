# Improvements to do in `@tinker/forms`

Known limitations of the forms package, written down so they are not forgotten. Each entry says
what the problem is, why it matters, and what to do. The gaps of the rest of the repository are in
the [issue tracker](https://github.com/ducthang-vu/tinker/issues).

## The form (`src/lib/form.ts`)

### 1. No async validators

**Problem.** Every rule is synchronous, so a value that needs a check elsewhere (an email that must
be unique, a code that must exist) cannot be validated. A node has no `pending` status while such a
check runs.

**To do.** Let a rule return a promise. A node is `pending` while its check runs, and its `status`
is neither valid nor invalid then. Debounce the check on each change, and drop a result that a newer
value has made stale.

### 2. Saving the model is not part of the form

**Problem.** `submit` sets the `submitted` flag and touches every field, and emits `submitted` with
the value. It does not save anything, so a save has no `pending` state, and an error from the server
cannot be shown on the field it belongs to.

**To do.** A mutation on the form that saves the model, with `pending` while it runs, and that maps
the server's errors onto the fields as errors with a `source` of "server". Where the save refuses an
invalid model is part of that design. `submit` itself does not refuse: a submit is an attempt.

### 3. Native controls not covered by `[field]`

**Problem.** `NativeField` handles text-like inputs, number inputs, checkboxes, radio buttons,
`textarea` and `select`. Other input types (date, file, range, color) are read and written as text,
and a radio group is one `NativeField` per button. A number input sets the model to a number, even
when the model holds a string.

**To do.** Add a read and write for each remaining kind, with its own test. Decide how a radio
group is one node, for example by a node of the group's value.

### 4. No nodes for the items of a list

**Problem.** A list is one field holding the whole list: its items have no nodes, so an item
cannot be disabled, bound to its own input, or checked by a rule.

**To do.** Give a list's node its items as nodes, keyed by a `track(p.lines, (line) => line.id)`
rule so a node follows its item when the list is reordered, and by the index without one. A group's
`children` is a signal, so the roll-up picks up the items as they are added.

### 5. Rules are fixed when the form is made

**Problem.** `form(model, rules)` reads the rules once. A rule cannot be added or removed later,
though its condition can read any signal. The roll-up depends on this: the node of every rule's path
and the nodes above it are made when the form is, so a rule added later would have no node above it
in the roll-up.

**To do.** Nothing yet: a condition that reads a signal covers the cases seen so far. A rule set
that changes would need the nodes above a new rule made when it is added.

### 6. A key named `then` has no node

**Problem.** A node is callable, so a node under `then` would make the tree a thenable, and
`await` would call it. The tree has no node for `then`.

**To do.** Nothing, unless a model needs such a key: then reach it through `focus(model, path)`.

### 7. The callback form of `form` is not built

**Problem.** `form(model, rules)` takes its rules as an array. A callback that receives the paths,
`form(model, (p) => [required(p.name)])`, reads more naturally and keeps the paths in one place.

**To do.** Add the overload, with the array form kept. Agreed, not built.

### 8. Events come only from nodes that exist

**Problem.** A node is made when a rule needs it or the app first reads it, so a node nobody has
read has no stream. When a group is disabled, its unread children emit no `disabledChanged`, and a
parent listening to the group hears only the nodes that exist.

**To do.** Decide whether a form should make every node of its model when it is made, so the
events are complete, or whether the events of unread nodes are none on purpose.
