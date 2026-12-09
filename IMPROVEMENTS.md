# Improvements to do

Known limitations, written down so they are not forgotten. Each entry says
what the problem is, why it matters, and what to do.

A package with its own file lists its gaps there:

- [`@tinker/functional`](packages/functional/IMPROVEMENTS.md): the functional library.
- [`@tinker/forms`](packages/forms/IMPROVEMENTS.md): forms.

## Build-time template compiler (`packages/compiler`)

### 1. Narrowing does not reach the values a template reads

**Problem.** `@if`, `@match` with a `present` case, and `when` guards do not narrow the value a
binding reads. An optional value bound to a non-optional input is therefore a type error at
build time, although the template is correct at run time. Templates have to work around it, with
a `@map` over a list that holds the value or nothing (see `docs/compiler.md`).

**To do.** Narrow the value in the branch of the `@if` or `@match`, as the check already narrows
the names a `@case` binds, so the branch reads it as the narrowed type.
