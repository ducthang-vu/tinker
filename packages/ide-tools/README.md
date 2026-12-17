# Tinker templates for VS Code

Syntax highlighting for Tinker templates. It colours Tinker's own syntax, so the
editor no longer reads it as broken markup:

- interpolations, `{{ todo.title | format(locale) }}`, with their expression coloured;
- bindings, `[class.done]="todo.done"`, `(click)="add()"` and `[(value)]="name"`, with the
  attribute name and the expression coloured;
- template references, `#name`;
- blocks, `@if`, `@else if`, `@else`, `@match`, `@case`, `@default`, `@map`, `@browser`,
  `@placeholder`, and `@with` with `@loading`, `@error`, `@empty`, `@ready`, `@fetched` and
  `@written`, and `@let` declarations, with `let`, `track` and `$index`, `$first`,
  `$last`, `$event` and the rest.

It works in `.html` files (a component's `templateUrl`) and in the template strings of
`.ts` and `.js` files (the `template:` of a component). The HTML grammar still colours the
tags and attributes; this extension only adds the Tinker parts. `<script>`, `<style>` and
HTML comments are left alone.

This is highlighting only. It does not report errors. For template errors, run the build,
or `tinker-check <file.ts>` from `@tinker/compiler`.

## Install

From a checkout of this repository:

```bash
cd packages/ide-tools
npm install
npm test                      # checks the grammar on sample templates
npx --yes @vscode/vsce package --no-dependencies   # writes tinker-vscode-<version>.vsix
```

Then in VS Code: Extensions, the `...` menu, **Install from VSIX...**, and choose the file.

## Layout

- `package.json`: the extension. Its `contributes.grammars` injects the grammar into
  `text.html.basic`, `source.ts` and `source.js`.
- `syntaxes/tinker.tmLanguage.json`: the grammar. Its `injectionSelector` limits it to
  HTML outside comments and `<script>`/`<style>`, and to template strings.
- `test/grammar.test.mjs`: tokenises sample templates with the same engines as VS Code
  (`vscode-textmate` and `vscode-oniguruma`), and checks the scopes of each part.
