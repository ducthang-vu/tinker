#!/usr/bin/env node
// The tick benchmark: how long one tick of change detection takes in headless Chromium, for a few
// kinds of change. Each scenario renders a component, makes one change, and times the tick that
// applies it, alone: the app is given a tick scheduler that holds the tick until the benchmark runs
// it, so the time has no frame wait in it. The time is the tick's own work, DOM writes included;
// the browser's style, layout and paint after it are not part of it.
//
//   node scripts/tick-bench.mjs [--scenarios bindings,map-replace,...] [--runs 30] [--warmup 5]
//     [--cpu 1,4] [--json <file>] [--chromium <path>]
//
// The app is generated in .bench/tick (git-ignored) and built in production mode, with no
// development-mode checks. The output is a markdown report on stdout. It needs the compiler built
// (`npm run build -w @tinker/compiler`) and Chromium for Playwright. Run it on an idle machine.

import { cpus, platform } from "node:os";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { serveBuilds, summarize } from "./startup-bench.mjs";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const WORK = join(REPO, ".bench", "tick");

/**
 * The scenarios: what each one renders, and the one change its tick applies. `size` is how many
 * bindings, rows or levels it has.
 */
export const SCENARIOS = {
  "bindings": { size: 1000, about: "one view with 1,000 text bindings; the signal they read changes" },
  "map-replace": { size: 5000, about: "a @map of 5,000 rows, replaced by 5,000 new rows" },
  "rows-update": {
    size: 2000,
    about: "a @map of 2,000 rows, each a component; every row's item changes, the rows are kept",
  },
  "rows-effects": {
    size: 1000,
    about: "as rows-update with 1,000 rows, each component's effect turning its input into what it shows",
  },
  "deep-tree": {
    size: 90,
    about: "90 nested components (core refuses more than 100), each passing a new input to the next",
  },
};

/** The names of the scenarios to run, from a comma-separated list. */
export function parseScenarios(list) {
  return list.split(",")
    .map((name) => {
      const trimmed = name.trim();
      if (!(trimmed in SCENARIOS)) {
        throw new Error(`Unknown scenario "${trimmed}": use ${Object.keys(SCENARIOS)
          .join(", ")}`);
      }
      return trimmed;
    });
}

/** The source of the scenarios: each template is written out, so the compiler reads it. */
function scenariosSource() {
  const bindings = SCENARIOS["bindings"].size;
  const depth = SCENARIOS["deep-tree"].size;
  const levels = Array.from({ length: depth }, (_, index) => depth - 1 - index)
    .map((level) => {
      const next = level + 1 < depth
        ? `<tk-level-${level + 1} [value]="value()"></tk-level-${level + 1}>`
        : "";
      return `@Component({
  selector: "tk-level-${level}",
  template: \`<p>{{ value() }}</p>${next}\`,
  imports: [${level + 1 < depth ? `Level${level + 1}` : ""}],
})
class Level${level} {
  readonly value = input.optional(0);
}
`;
    })
    .join("\n");
  return `import { Component, Effects, inject, input, signal } from "@tinker/core";

/** A list of items, each with an id (its track key), a label and a value. */
function items(count: number, generation: number, value = 0) {
  return Array.from({ length: count }, (_, index) => ({
    id: generation * count + index,
    label: \`row \${index} of generation \${generation}\`,
    value,
  }));
}

@Component({
  selector: "tk-bindings",
  template: \`${"<span>{{ n() }}</span>".repeat(bindings)}\`,
})
export class Bindings {
  readonly n = signal(0);
}

@Component({
  selector: "tk-map-replace",
  template: \`<ul>@map items(); let item; track item.id { <li>{{ item.label }}</li> }</ul>\`,
})
export class MapReplace {
  readonly items = signal(items(${SCENARIOS["map-replace"].size}, 0));
}

@Component({ selector: "tk-cell", template: \`<b>{{ value() }}</b>\` })
class Cell {
  readonly value = input.optional(0);
}

@Component({
  selector: "tk-rows-update",
  template: \`<ul>@map items(); let item; track item.id { <li><tk-cell [value]="item.value"></tk-cell></li> }</ul>\`,
  imports: [Cell],
})
export class RowsUpdate {
  readonly items = signal(items(${SCENARIOS["rows-update"].size}, 0));
}

@Component({ selector: "tk-effect-cell", template: \`<b>{{ doubled() }}</b>\` })
class EffectCell {
  readonly value = input.optional(0);
  readonly doubled = signal(0);
  constructor() {
    inject(Effects)
      .create(() => this.doubled.set(this.value() * 2));
  }
}

@Component({
  selector: "tk-rows-effects",
  template: \`<ul>@map items(); let item; track item.id { <li><tk-effect-cell [value]="item.value"></tk-effect-cell></li> }</ul>\`,
  imports: [EffectCell],
})
export class RowsEffects {
  readonly items = signal(items(${SCENARIOS["rows-effects"].size}, 0));
}

${levels}
@Component({
  selector: "tk-deep-tree",
  template: \`<tk-level-0 [value]="value()"></tk-level-0>\`,
  imports: [Level0],
})
export class DeepTree {
  readonly value = signal(0);
}

/** Each scenario: its component, the change its tick applies, and a check of the page after it. */
export const SCENARIOS = {
  "bindings": {
    type: Bindings,
    change: (app: Bindings) => app.n.set(1),
    check: (host: Element) => host.querySelectorAll("span")[${bindings - 1}]?.textContent === "1",
  },
  "map-replace": {
    type: MapReplace,
    change: (app: MapReplace) => app.items.set(items(${SCENARIOS["map-replace"].size}, 1)),
    check: (host: Element) => host.querySelectorAll("li").length === ${SCENARIOS["map-replace"].size}
      && host.querySelector("li")?.textContent === "row 0 of generation 1",
  },
  "rows-update": {
    type: RowsUpdate,
    change: (app: RowsUpdate) => app.items.set(items(${SCENARIOS["rows-update"].size}, 0, 1)),
    check: (host: Element) => [...host.querySelectorAll("b")].every((b) => b.textContent === "1"),
  },
  "rows-effects": {
    type: RowsEffects,
    change: (app: RowsEffects) => app.items.set(items(${SCENARIOS["rows-effects"].size}, 0, 1)),
    check: (host: Element) => [...host.querySelectorAll("b")].every((b) => b.textContent === "2"),
  },
  "deep-tree": {
    type: DeepTree,
    change: (app: DeepTree) => app.value.set(1),
    check: (host: Element) => [...host.querySelectorAll("p")].every((p) => p.textContent === "1")
      && host.querySelectorAll("p").length === ${depth},
  },
} as const;
`;
}

/**
 * The files of the benchmark app, keyed by their path in it. `tokens` is the path of core's
 * tokens module, for the tick scheduler's token, which core does not export.
 *
 * @param {string} tokens The import path of packages/core/src/view/internal/tokens.ts.
 * @returns {Map<string, string>} The files.
 */
export function generateTickApp(tokens) {
  const files = new Map();
  files.set(
    "index.html",
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Tick benchmark</title>
  </head>
  <body>
    <script type="module" src="./src/main.ts"></script>
  </body>
</html>
`,
  );
  files.set("src/scenarios.ts", scenariosSource());
  files.set(
    "src/main.ts",
    `import { bootstrap, provide } from "@tinker/core";
import { TICK_SCHEDULER } from ${JSON.stringify(tokens)};
import { SCENARIOS } from "./scenarios.ts";

/** Holds the requested tick, so the benchmark runs it, and times it, alone. */
let held: (() => void) | undefined;
const scheduler = {
  schedule(run: () => void): void {
    held = run;
  },
};

/** Runs the ticks held, until none is requested. */
function flush(): void {
  while (held !== undefined) {
    const run = held;
    held = undefined;
    run();
  }
}

/** Renders the scenario \`runs + warmup\` times; returns the times of the last \`runs\` ticks, in ms. */
function measure(name: keyof typeof SCENARIOS, runs: number, warmup: number): number[] {
  const scenario = SCENARIOS[name];
  const samples: number[] = [];
  for (let run = 0; run < warmup + runs; run++) {
    const host = document.createElement("div");
    document.body.append(host);
    const app = bootstrap(scenario.type as never, {
      host,
      providers: [provide(TICK_SCHEDULER, { useValue: scheduler })],
    });
    flush();
    const start = performance.now();
    scenario.change(app.root.instance as never);
    flush();
    const time = performance.now() - start;
    if (!scenario.check(host)) {
      throw new Error(\`\${name}: the page is not what the change should give\`);
    }
    app.destroy();
    host.remove();
    if (run >= warmup) {
      samples.push(time);
    }
  }
  return samples;
}

Object.assign(window, { tickBench: measure, tickBenchReady: true });
`,
  );
  return files;
}

/** The markdown report: one row per scenario and CPU slowdown. */
export function renderReport(report) {
  const f = (value) => value.toFixed(2);
  return [
    "# Tick benchmark",
    "",
    `Machine: ${report.machine.cpu} (${report.machine.cores} cores), ${report.machine.platform}, Chromium ${report.machine.chromium}. Node ${report.machine.node}.`,
    "",
    "Time of one tick, in ms: change detection's work for one change, DOM writes included, without style, layout or paint.",
    "",
    "| Scenario | CPU slowdown | Median | p90 | Min | Runs |",
    "|---|---|---|---|---|---|",
    ...report.runs.map((run) =>
      `| ${run.scenario} | ${run.cpu}x | ${f(run.median)} | ${f(run.p90)} | ${f(run.min)} | ${run.count} |`),
    "",
    "Scenarios:",
    "",
    ...report.runs
      .map((run) => run.scenario)
      .filter((name, index, names) => names.indexOf(name) === index)
      .map((name) => `- \`${name}\`: ${SCENARIOS[name].about}.`),
    "",
  ].join("\n");
}

/** Builds the app in production mode. */
async function buildApp(root, outDir) {
  const { build } = await import("vite");
  const { tinkerConfig } = await import("@tinker/compiler");
  const config = tinkerConfig();
  await build({
    root,
    configFile: false,
    base: "/tick/",
    logLevel: "error",
    mode: "production",
    build: { outDir, emptyOutDir: true },
    resolve: { alias: [...config.aliases] },
    plugins: [...config.plugins],
  });
}

/** Runs the benchmark, as the command line does. */
async function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      scenarios: { type: "string", default: Object.keys(SCENARIOS)
        .join(",") },
      runs: { type: "string", default: "30" },
      warmup: { type: "string", default: "5" },
      cpu: { type: "string", default: "1,4" },
      json: { type: "string" },
      chromium: { type: "string" },
    },
  });
  const scenarios = parseScenarios(values.scenarios);
  const runs = Number(values.runs);
  const warmup = Number(values.warmup);
  if (!Number.isInteger(runs) || runs < 1 || !Number.isInteger(warmup) || warmup < 0) {
    throw new Error("--runs must be a whole number of at least 1, and --warmup at least 0");
  }
  const slowdowns = values.cpu.split(",")
    .map(Number);

  const root = join(WORK, "app");
  const out = join(WORK, "out");
  rmSync(WORK, { recursive: true, force: true });
  const tokens = join(REPO, "packages/core/src/view/internal/tokens.ts");
  for (const [file, content] of generateTickApp(tokens)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  process.stderr.write("building the tick app\n");
  await buildApp(root, join(out, "tick"));

  const { chromium } = await import("@playwright/test");
  const server = await serveBuilds(out);
  const url = `http://127.0.0.1:${server.address().port}/tick/`;
  const browser = await chromium.launch({ headless: true, executablePath: values.chromium });
  const report = {
    machine: {
      cpu: cpus()[0]?.model ?? "unknown",
      cores: cpus().length,
      platform: platform(),
      chromium: browser.version(),
      node: process.version,
    },
    runs: [],
  };
  try {
    for (const scenario of scenarios) {
      for (const cpu of slowdowns) {
        // A fresh page per scenario and slowdown, so one scenario's garbage is not another's cost.
        const context = await browser.newContext();
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        if (cpu > 1) {
          await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: cpu });
        }
        await page.goto(url, { waitUntil: "load" });
        await page.waitForFunction(() => window.tickBenchReady === true);
        const samples = await page.evaluate(
          ([name, count, extra]) => window.tickBench(name, count, extra),
          [scenario, runs, warmup],
        );
        await context.close();
        if (errors.length > 0) {
          throw new Error(`${scenario} reported an error: ${errors[0]}`);
        }
        const summary = summarize(samples);
        report.runs.push({ scenario, cpu, ...summary, samples });
        process.stderr.write(`${scenario} ${cpu}x: ${summary.median.toFixed(2)} ms\n`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (values.json !== undefined) {
    writeFileSync(resolve(values.json), JSON.stringify(report, null, 2));
  }
  process.stdout.write(renderReport(report));
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main(process.argv.slice(2));
}
