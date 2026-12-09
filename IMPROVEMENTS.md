# Improvements to do

Known limitations, written down so they are not forgotten. Each entry says
what the problem is, why it matters, and what to do.

A package with its own file lists its gaps there:

- [`@tinker/functional`](packages/functional/IMPROVEMENTS.md): the functional library.
- [`@tinker/forms`](packages/forms/IMPROVEMENTS.md): forms.

## Build-time template compiler (`packages/compiler`)

### 1. A `when` guard does not narrow the value a template reads

**Problem.** A `when` guard does not narrow the value it tests. An optional value bound to a
non-optional input inside a guarded case is therefore a type error at build time, although the
template is correct at run time. Templates have to work around it, with a `@map` over a list that
holds the value or nothing (see `docs/compiler.md`).

**To do.** Narrow the value in the guarded case's branch, as the check narrows the value in the
branches of `@if` and of `@match` patterns.
