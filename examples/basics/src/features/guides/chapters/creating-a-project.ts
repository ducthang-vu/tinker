// Chapter 1 of the guides: creating a project with `tinker new`. It starts with the simplest use,
// then goes through each option of the command. The samples are data, shown by CodeBlock.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const QUICK_START = "tinker new shop";

const QUICK_START_NEXT = [
  "cd shop",
  "npm install",
  "npm run dev",
].join("\n");

const WRITTEN = [
  "shop/",
  "  index.html        the page, with the root element <app-root>",
  "  package.json      the scripts dev, build, preview, typecheck and test",
  "  tinker.json       the settings: the selector prefix (and the test runner, if not vitest)",
  "  vite.config.ts    the build settings, from @tinker/compiler",
  "  tsconfig.json     strict TypeScript for src/ and vite.config.ts",
  "  .gitignore        node_modules/, dist/ and logs",
  "  README.md         the commands of the app",
  "  src/main.ts       bootstraps the root component",
  "  src/app.ts        the root component, App",
].join("\n");

const NAME_EXAMPLES = [
  "tinker new my-shop",
  "tinker new My_Shop",
].join("\n");

const DIR_EXAMPLE = "tinker new shop --dir examples";

const PREFIX_EXAMPLE = "tinker new shop --prefix sh";

const TEST_RUNNER_EXAMPLES = [
  "tinker new shop                       # vitest, the default",
  "tinker new shop --test-runner node    # Node's built-in test runner",
].join("\n");

const INSTALL_EXAMPLE = "tinker new shop --install";

const IN_REPOSITORY = [
  "npm install",
  "npm run build -w @tinker/compiler",
  "npm run build -w @tinker/cli",
  "cd examples",
  "npx tinker new shop",
  "cd shop",
  "npm install",
  "npm run dev",
].join("\n");

@Component({
  selector: "tk-creating-a-project",
  styles: `
    tk-creating-a-project { display: block; max-width: 46rem; }
    .guide-table {
      width: 100%;
      margin-top: 1rem;
      border-collapse: collapse;
      font-size: 0.95rem;
    }
    .guide-table th,
    .guide-table td {
      text-align: left;
      padding: 0.5rem 0.6rem;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    .guide-table th { color: var(--muted); font-weight: 600; }
    .guide-table td:first-child { white-space: nowrap; }
  `,
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 1</p>
      <h1 i18n>Creating a project</h1>
      <p class="lede" i18n>
        A Tinker app starts with one command, <code>tinker new</code>. The first section is the
        simplest use. The rest covers each option the command takes.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        Run <code>tinker new</code> with a name. It writes a new app into a folder of that name,
        in the folder you run it from.
      </p>
      <tk-code-block [code]="quickStart"></tk-code-block>
      <p i18n>Then, in the app's folder, install its packages and start it:</p>
      <tk-code-block [code]="quickStartNext"></tk-code-block>
      <p i18n>
        The page shows the app's name, <code>shop</code>, from the root component in
        <code>src/app.ts</code>. <code>npm run dev</code> serves the app until you stop it.
      </p>
      <p i18n>
        <strong>Note:</strong> Tinker's packages are private, so a new app can install them only
        inside this repository. The section "Inside this repository" below shows how.
      </p>

      <h2 i18n>What it writes</h2>
      <p i18n>
        The app is complete: every file it needs is written, and nothing else is needed before
        <code>npm install</code>.
      </p>
      <tk-code-block [code]="written"></tk-code-block>

      <h2 i18n>The options</h2>
      <p i18n>
        Each option goes after <code>tinker new</code>, with the name. The options can come before
        the name too. The sections below take them one at a time.
      </p>

      <h2 i18n>The name</h2>
      <p i18n>
        The name is a package name: lower case letters, digits and dashes, starting with a letter.
        It is the folder's name, and the app's title.
      </p>
      <tk-code-block [code]="nameExamples"></tk-code-block>
      <p i18n>
        The second command stops with exit code 2, and says:
        <code>"My_Shop" is not a valid app name: use lower case letters, digits and dashes</code>.
        Nothing is written.
      </p>

      <h2 i18n>Where the app goes: <code>--dir</code></h2>
      <p i18n>
        <code>--dir</code> names the folder to write the app into. The default is the folder you run
        the command in. The folder is created if it does not exist.
      </p>
      <tk-code-block [code]="dirExample"></tk-code-block>
      <p i18n>
        That writes the app to <code>examples/shop</code>. If <code>examples/shop</code> already
        exists and is not empty, the command stops with exit code 2 and writes nothing, so no file
        is overwritten.
      </p>

      <h2 i18n>The selector prefix: <code>--prefix</code></h2>
      <p i18n>
        The prefix starts the selector of each component. It is lower case letters and digits,
        starting with a letter, and the default is <code>app</code>. The root component's selector
        is the prefix followed by <code>-root</code>.
      </p>
      <tk-code-block [code]="prefixExample"></tk-code-block>
      <p i18n>
        That gives the root component the selector <code>sh-root</code>, and <code>index.html</code>
        holds <code>&lt;sh-root&gt;</code>. The prefix is stored in <code>tinker.json</code>, which
        <code>tinker generate</code> reads, so a component generated later gets a selector such as
        <code>sh-cart</code>.
      </p>

      <h2 i18n>The test runner: <code>--test-runner</code></h2>
      <p i18n>
        The app's tests run with vitest by default: <code>npm test</code> runs <code>vitest run</code>.
        <code>--test-runner node</code> uses Node's built-in test runner instead, which needs Node
        22.6 or later and no test framework.
      </p>
      <tk-code-block [code]="testRunnerExamples"></tk-code-block>

      <h2 i18n>Installing at once: <code>--install</code></h2>
      <p i18n>
        <code>--install</code> runs <code>npm install</code> in the new app, after it is written.
        When the install succeeds, the command says to run <code>npm run dev</code> in the app.
      </p>
      <tk-code-block [code]="installExample"></tk-code-block>

      <h2 i18n>Inside this repository</h2>
      <p i18n>
        A new app depends on Tinker's packages, which are private, so <code>npm install</code> can
        link them only inside this repository's workspace. The root <code>package.json</code> lists
        <code>examples/*</code>, so the app goes in <code>examples/</code>. Do these steps once, in
        this repository:
      </p>
      <ul>
        <li i18n>
          Install the packages of the workspace, then build the compiler, which the app's build
          reads, and the CLI, which the <code>tinker</code> command runs.
        </li>
        <li i18n>Create the app in <code>examples/</code>, then install and run it there.</li>
      </ul>
      <tk-code-block [code]="inRepository"></tk-code-block>

      <h2 i18n>Exit codes</h2>
      <p i18n>The command reports its result with its exit code. Its messages go to stderr.</p>
      <table class="guide-table">
        <thead>
          <tr><th>Code</th><th>Meaning</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>0</td>
            <td>The app is written, and installed too with <code>--install</code>.</td>
          </tr>
          <tr>
            <td>1</td>
            <td>
              <code>--install</code> was given and <code>npm install</code> failed. The app is still
              written: run <code>npm install</code> in its folder.
            </td>
          </tr>
          <tr>
            <td>2</td>
            <td>
              A usage or input error: no name, an extra argument, an invalid name, prefix or test
              runner, an unknown option, or a folder that exists and is not empty. Nothing is
              written.
            </td>
          </tr>
        </tbody>
      </table>

      <p i18n>
        The full reference of the command, with <code>dev</code>, <code>build</code> and
        <code>preview</code>, is in <code>docs/cli.md</code> in the repository.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class CreatingAProject {
  readonly quickStart = QUICK_START;
  readonly quickStartNext = QUICK_START_NEXT;
  readonly written = WRITTEN;
  readonly nameExamples = NAME_EXAMPLES;
  readonly dirExample = DIR_EXAMPLE;
  readonly prefixExample = PREFIX_EXAMPLE;
  readonly testRunnerExamples = TEST_RUNNER_EXAMPLES;
  readonly installExample = INSTALL_EXAMPLE;
  readonly inRepository = IN_REPOSITORY;
}
