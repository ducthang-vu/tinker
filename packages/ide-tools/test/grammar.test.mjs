// Tests the Tinker grammar on sample templates: each token's scopes, read with vscode-textmate
// and vscode-oniguruma, the engines VS Code uses. Run with `npm test` in this folder.
// The grammar is tested alone: its injection into HTML and TypeScript is set by VS Code's
// `injectTo` and `injectionSelector`, which this test does not load.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import oniguruma from "vscode-oniguruma";
import textmate from "vscode-textmate";

const { loadWASM, createOnigScanner, createOnigString } = oniguruma;
const { Registry, parseRawGrammar } = textmate;

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const wasmPath = createRequire(import.meta.url)
  .resolve("vscode-oniguruma/release/onig.wasm");
const wasm = await readFile(wasmPath);
await loadWASM(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength));

const grammarText = await readFile(join(root, "syntaxes/tinker.tmLanguage.json"), "utf8");
const registry = new Registry({
  onigLib: Promise.resolve({ createOnigScanner, createOnigString }),
  loadGrammar: async (scope) =>
    scope === "tinker.template.injection" ? parseRawGrammar(grammarText, "tinker.tmLanguage.json") : null,
});
const grammar = await registry.loadGrammar("tinker.template.injection");

/** The tokens of `line`, each with its text and its scopes. */
function tokensOf(line) {
  const result = grammar.tokenizeLine(line, null);
  return result.tokens.map((token) => ({
    text: line.slice(token.startIndex, token.endIndex),
    scopes: token.scopes,
  }));
}

/** The scopes of the first token whose text is `text`; fails when there is none. */
function scopesOf(line, text) {
  const token = tokensOf(line)
    .find((candidate) => candidate.text === text);
  assert.ok(token, `no token "${text}" in ${JSON.stringify(line)}: ${JSON.stringify(tokensOf(line))}`);
  return token.scopes;
}

test("interpolations take the whole {{ }} and colour their expression", () => {
  assert.ok(scopesOf("<p>{{ store.done() }}</p>", "done")
    .includes("meta.interpolation.tinker"));
  assert.ok(scopesOf("{{ store.done() }}", "done")
    .includes("entity.name.function.tinker"));
  assert.ok(tokensOf("{{ a }}")
    .some((token) => token.scopes.includes("punctuation.definition.interpolation.begin.tinker")));
});

test("a string inside an interpolation is a string", () => {
  assert.ok(scopesOf("{{ 'x' }}", "'x'")
    .includes("string.quoted.single.tinker"));
});

test("control-flow keywords are keywords, including the two-word else if", () => {
  assert.ok(scopesOf("@if (todo.done) { x }", "if")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("} @else if (y) { z }", "else if")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("@match state { @case \"loading\" { } @default { } }", "match")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("@match state { @case \"loading\" { } }", "case")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("@map store.todos(); let todo; track todo.id {", "map")
    .includes("keyword.control.block.tinker"));
});

test("@with and the blocks of a resource's states are keywords, and a state word in prose is not", () => {
  assert.ok(scopesOf("@with (user) { @loading { } }", "with")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("@with (user) { @loading { } }", "loading")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("@ready ({ name }) {", "ready")
    .includes("keyword.control.block.tinker"));
  assert.ok(!tokensOf("we are @ready now")
    .some((token) => token.scopes.includes("keyword.control.block.tinker")));
});

test("an @ inside a word is not a block", () => {
  assert.ok(!tokensOf("write to me@if.example")
    .some((token) => token.scopes.includes("keyword.control.block.tinker")));
});

test("@let declares a name, and the expression after it is coloured", () => {
  assert.ok(scopesOf("@let total = store.todos().length;", "@let")
    .includes("keyword.control.block.tinker"));
  assert.ok(scopesOf("@let total = 2;", "2")
    .includes("constant.numeric.tinker"));
});

test("an input, an output and a two-way binding name their attribute", () => {
  assert.ok(scopesOf("<li [class.done]=\"todo.done\">", "class.done")
    .includes("entity.other.attribute-name.tinker"));
  assert.ok(scopesOf("<button (click)=\"add()\">", "click")
    .includes("entity.other.attribute-name.tinker"));
  assert.ok(scopesOf("<input [(value)]=\"name\">", "value")
    .includes("entity.other.attribute-name.tinker"));
});

test("a binding's value is an expression, and a single-quoted value too", () => {
  assert.ok(scopesOf("<li [class.done]=\"todo.done\">", "todo.done")
    .includes("meta.binding.tinker"));
  assert.ok(scopesOf("<li [class.done]='todo.done'>", "todo.done")
    .includes("meta.binding.tinker"));
});

test("a template reference is an attribute name", () => {
  assert.ok(scopesOf("<input #name>", "#name")
    .includes("entity.other.attribute-name.tinker"));
});

test("a $ variable is a language variable", () => {
  assert.ok(scopesOf("{{ $index + 1 }}", "$index")
    .includes("variable.language.tinker"));
});

test("plain HTML text without Tinker syntax gets no Tinker scopes", () => {
  for (const token of tokensOf("<p>Hello, world.</p>")) {
    assert.ok(!token.scopes.slice(1)
      .some((scope) => scope.includes("tinker")), `${token.text} has ${token.scopes}`);
  }
});
