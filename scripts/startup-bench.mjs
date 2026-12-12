#!/usr/bin/env node
// The start-up benchmark: how much the emitted trees (`emit: true` in tinkerConfig) gain over the
// template strings, measured in headless Chromium on each app, under CPU and network throttling.
//
// For each app, the script builds it twice (strings, trees), serves both builds, and loads each
// one in a fresh browser context, alternating the two builds so drift in the machine affects both.
// The time is from navigation start until every ready selector of the app is in the page.
//
//   node scripts/startup-bench.mjs [--apps basics,large-50,large-200] [--loads 30]
//     [--cpu 1,4] [--network none,fast-3g] [--json <file>] [--chromium <path>]
//
// Apps: `basics` is the example app (examples/basics); `large-<n>` is a generated app with n
// widget components, written to .bench/apps (git-ignored). The output is a markdown report on
// stdout. It needs the compiler built (`npm run build -w @tinker/compiler`) and Chromium for
// Playwright. It runs the loads one at a time, so run it on an otherwise idle machine.

import { createServer } from "node:http";
import { cpus, platform } from "node:os";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const WORK = join(REPO, ".bench");
const MODES = ["strings", "trees"];

/** The elements of the example app's home page, the six demo cards: ready when all are rendered. */
const BASICS_READY = [
  "tk-counter",
  "tk-clock",
  "tk-todos",
  "tk-patterns",
  "tk-notice",
  "tk-plurals",
];

/**
 * The network conditions, as the DevTools presets give them: latency in ms, throughput in bytes a
 * second. `none` is the local network, with no throttling.
 */
export const NETWORKS = {
  "none": null,
  "fast-3g": { latency: 562.5, downloadThroughput: 200_000, uploadThroughput: 93_750 },
};

/**
 * The median, the 90th percentile (nearest rank) and the minimum of a list of times.
 *
 * @param {readonly number[]} samples The times, in milliseconds. Not empty.
 * @returns {{ median: number, p90: number, min: number, count: number }}
 */
export function summarize(samples) {
  if (samples.length === 0) {
    throw new Error("summarize needs at least one sample");
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
  const rank = Math.ceil(0.9 * sorted.length) - 1;
  return { median, p90: sorted[rank], min: sorted[0], count: sorted.length };
}

/**
 * How much faster the emitted build is, as a percentage of the strings build, by median.
 *
 * @param {number} stringsMedian The median of the strings build, in milliseconds.
 * @param {number} treesMedian The median of the trees build, in milliseconds.
 * @returns {number} Positive when the trees are faster.
 */
export function gainPercent(stringsMedian, treesMedian) {
  return ((stringsMedian - treesMedian) / stringsMedian) * 100;
}

/**
 * The gzipped size of a file's bytes, at the highest compression.
 *
 * @param {Uint8Array} bytes The file's bytes.
 * @returns {number} The size in bytes.
 */
export function gzipSize(bytes) {
  return gzipSync(bytes, { level: 9 }).length;
}

/** The source of one widget of the generated app: a signal, a condition, a list and a click. */
function widgetSource(index) {
  return `import { Component, signal } from "@tinker/core";

// Widget ${index} of the generated benchmark app.
@Component({
  selector: "tk-widget-${index}",
  template: \`
    <section class="widget">
      <h3>Widget ${index}</h3>
      <p>Count: {{ count() }}</p>
      @if (count() > 0) {
        <span class="positive">positive</span>
      } @else {
        <span>zero</span>
      }
      <button (click)="increment()">Add one</button>
      <ul>
        @map items(); let item; track item {
          <li>{{ item }}</li>
        }
      </ul>
    </section>
  \`,
})
export class Widget${index} {
  readonly count = signal(0);
  readonly items = signal(["alpha", "beta", "gamma"]);

  increment(): void {
    this.count.update((count) => count + 1);
  }
}
`;
}

/**
 * The source files of a generated app with `count` widget components, keyed by their path in the
 * app. The root component renders every widget, then a `.bench-ready` element after them.
 *
 * @param {number} count How many widgets.
 * @returns {Map<string, string>} The files.
 */
export function generateLargeApp(count) {
  const files = new Map();
  files.set(
    "index.html",
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Start-up benchmark</title>
  </head>
  <body>
    <tk-bench-app></tk-bench-app>
    <script type="module" src="./src/main.ts"></script>
  </body>
</html>
`,
  );
  files.set(
    "src/main.ts",
    `import { bootstrap } from "@tinker/core";
import { BenchApp } from "./app.ts";

bootstrap(BenchApp);
`,
  );
  const imports = [];
  const names = [];
  const tags = [];
  for (let index = 0; index < count; index++) {
    const name = `Widget${index}`;
    names.push(name);
    imports.push(`import { ${name} } from "./widgets/widget-${index}.ts";`);
    tags.push(`      <tk-widget-${index}></tk-widget-${index}>`);
    files.set(`src/widgets/widget-${index}.ts`, widgetSource(index));
  }
  files.set(
    "src/app.ts",
    `import { Component } from "@tinker/core";
${imports.join("\n")}

@Component({
  selector: "tk-bench-app",
  template: \`
    <main class="bench">
${tags.join("\n")}
    </main>
    <div class="bench-ready"></div>
  \`,
  imports: [${names.join(", ")}],
})
export class BenchApp {}
`,
  );
  return files;
}

/** The apps to measure, from their names: `basics`, or `large-<n>`. */
export function parseApps(list) {
  return list.split(",")
    .map((name) => {
      const trimmed = name.trim();
      if (trimmed === "basics") {
        return { name: "basics", root: join(REPO, "examples/basics"), ready: BASICS_READY };
      }
      const match = /^large-(\d+)$/.exec(trimmed);
      if (match === null || Number(match[1]) < 1) {
        throw new Error(`Unknown app "${trimmed}": use basics or large-<n>`);
      }
      return { name: trimmed, root: join(WORK, "apps", trimmed), ready: [".bench-ready"], count: Number(match[1]) };
    });
}

/** Every file under a folder, as paths relative to it. */
function listFiles(folder, prefix = "") {
  return readdirSync(join(folder, prefix), { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(prefix, entry.name);
      return entry.isDirectory() ? listFiles(folder, path) : [path];
    });
}

/** The raw and gzipped sizes of the JavaScript and CSS a build writes. */
export function bundleSizes(outDir) {
  const files = listFiles(outDir)
    .filter((file) => [".js", ".css"].includes(extname(file)));
  return files.reduce((total, file) => {
    const bytes = readFileSync(join(outDir, file));
    return { raw: total.raw + bytes.length, gzip: total.gzip + gzipSize(bytes) };
  }, { raw: 0, gzip: 0 });
}

/** Builds an app once, emitting its trees or keeping the template strings. */
async function buildVariant(app, mode) {
  const { build } = await import("vite");
  const { tinkerConfig } = await import("@tinker/compiler");
  const name = `${app.name}-${mode}`;
  const outDir = join(WORK, "out", name);
  rmSync(outDir, { recursive: true, force: true });
  const config = tinkerConfig({ emit: mode === "trees" });
  await build({
    root: app.root,
    configFile: false,
    base: `/${name}/`,
    logLevel: "error",
    build: { outDir, emptyOutDir: true },
    resolve: { alias: [...config.aliases] },
    plugins: [...config.plugins],
  });
  return { name, outDir, sizes: bundleSizes(outDir) };
}

/** Serves the builds: each is in its own folder, which is its base, as the app is built. */
export function serveBuilds(root) {
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
  };
  const compressed = new Map();
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    let file = join(root, path);
    if (!existsSync(file) || statSync(file)
      .isDirectory()) {
      // An unknown path is the page of its build, as a single-page app serves it.
      file = join(root, path.split("/")[1], "index.html");
    }
    if (!existsSync(file)) {
      response.writeHead(404)
        .end();
      return;
    }
    const headers = { "Content-Type": types[extname(file)] ?? "application/octet-stream" };
    // A host serves the gzipped file to a browser that accepts it, and the transfer is what a
    // slow network pays for, so the server does the same. Each file is compressed once.
    if (String(request.headers["accept-encoding"] ?? "")
      .includes("gzip")) {
      if (!compressed.has(file)) {
        compressed.set(file, gzipSync(readFileSync(file), { level: 9 }));
      }
      response.writeHead(200, { ...headers, "Content-Encoding": "gzip", "Vary": "Accept-Encoding" });
      response.end(compressed.get(file));
      return;
    }
    response.writeHead(200, headers);
    response.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

/**
 * Runs in the page before any script: records when every ready selector is in the document, as
 * the time since navigation start. Runs once per load.
 */
function observeReady(selectors) {
  const check = () => {
    const present = selectors.every((selector) => document.querySelector(selector) !== null);
    if (window.__readyAt === undefined && present) {
      window.__readyAt = performance.now();
    }
  };
  new MutationObserver(check)
    .observe(document, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", check);
}

/** Applies the CPU slowdown and the network conditions to a page, through the DevTools protocol. */
async function applyConditions(session, { cpu, network }) {
  if (cpu > 1) {
    await session.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  }
  const conditions = NETWORKS[network];
  if (conditions !== null) {
    await session.send("Network.enable");
    await session.send("Network.emulateNetworkConditions", { offline: false, ...conditions });
  }
}

/**
 * Loads one build in a fresh browser context (so nothing is cached) and returns when it was ready,
 * and how many elements the page had then.
 *
 * @throws If the page reports an error, so a broken build is not measured.
 */
async function measureLoad(browser, url, app, conditions) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await applyConditions(await context.newCDPSession(page), conditions);
    await page.addInitScript(observeReady, app.ready);
    await page.goto(url, { waitUntil: "load", timeout: 120_000 });
    await page.waitForFunction(
      () => window.__readyAt !== undefined,
      undefined,
      { timeout: 120_000 },
    );
    const readyAt = await page.evaluate(() => window.__readyAt);
    const elements = await page.evaluate(() => document.querySelectorAll("*").length);
    if (errors.length > 0) {
      throw new Error(`${url} reported an error: ${errors[0]}`);
    }
    return { readyAt, elements };
  } finally {
    await context.close();
  }
}

/** The markdown report: the bundle sizes, then one row per app and condition. */
export function renderReport(report) {
  const bundle = [
    "| App | Strings (raw / gzip) | Trees (raw / gzip) | Extra gzip |",
    "|---|---|---|---|",
    ...report.apps.map((app) => {
      const strings = app.bundle.strings;
      const trees = app.bundle.trees;
      return `| ${app.name} | ${strings.raw} / ${strings.gzip} B | ${trees.raw} / ${trees.gzip} B | ${trees.gzip - strings.gzip} B |`;
    }),
  ];
  const timing = [
    "| App | CPU slowdown | Network | Strings median (p90) | Trees median (p90) | Gain | Loads |",
    "|---|---|---|---|---|---|---|",
    ...report.runs.map((run) => {
      const f = (value) => value.toFixed(1);
      return `| ${run.app} | ${run.cpu}x | ${run.network} | ${f(run.strings.median)} ms (${f(run.strings.p90)}) | ${f(run.trees.median)} ms (${f(run.trees.p90)}) | ${run.gainPercent.toFixed(1)} % | ${run.strings.count} |`;
    }),
  ];
  return [
    `# Start-up benchmark`,
    "",
    `Machine: ${report.machine.cpu} (${report.machine.cores} cores), ${report.machine.platform}, Chromium ${report.machine.chromium}. Node ${report.machine.node}.`,
    "",
    "Time from navigation start until every ready element of the app is in the page. Gain is the trees' median against the strings' median.",
    "",
    "## Bundle size",
    "",
    ...bundle,
    "",
    "## Start-up time",
    "",
    ...timing,
    "",
  ].join("\n");
}

/** Runs the benchmark, as the command line does. */
async function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      apps: { type: "string", default: "basics,large-50,large-200" },
      loads: { type: "string", default: "30" },
      cpu: { type: "string", default: "1,4" },
      network: { type: "string", default: "none" },
      json: { type: "string" },
      chromium: { type: "string" },
    },
  });
  const apps = parseApps(values.apps);
  const loads = Number(values.loads);
  if (!Number.isInteger(loads) || loads < 1) {
    throw new Error("--loads must be a whole number of at least 1");
  }
  const slowdowns = values.cpu.split(",")
    .map(Number);
  const networks = values.network.split(",");
  for (const network of networks) {
    if (!(network in NETWORKS)) {
      throw new Error(`Unknown network "${network}": use ${Object.keys(NETWORKS)
        .join(" or ")}`);
    }
  }

  const { chromium } = await import("@playwright/test");
  rmSync(join(WORK, "out"), { recursive: true, force: true });
  const bundles = [];
  for (const app of apps) {
    if (app.count !== undefined) {
      rmSync(app.root, { recursive: true, force: true });
      for (const [file, content] of generateLargeApp(app.count)) {
        mkdirSync(dirname(join(app.root, file)), { recursive: true });
        writeFileSync(join(app.root, file), content);
      }
    }
    const builds = {};
    for (const mode of MODES) {
      process.stderr.write(`building ${app.name} (${mode})\n`);
      builds[mode] = await buildVariant(app, mode);
    }
    bundles.push({ app, builds });
  }

  const server = await serveBuilds(join(WORK, "out"));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, executablePath: values.chromium });
  const report = {
    machine: {
      cpu: cpus()[0]?.model ?? "unknown",
      cores: cpus().length,
      platform: platform(),
      chromium: browser.version(),
      node: process.version,
    },
    apps: bundles.map(({ app, builds }) => ({
      name: app.name,
      bundle: { strings: builds.strings.sizes, trees: builds.trees.sizes },
    })),
    runs: [],
  };
  try {
    for (const { app, builds } of bundles) {
      for (const cpu of slowdowns) {
        for (const network of networks) {
          const conditions = { cpu, network };
          const url = (mode) => `${origin}/${builds[mode].name}/`;
          // One untimed load of each build, so the first timed load is not the browser's warm-up.
          for (const mode of MODES) {
            await measureLoad(browser, url(mode), app, conditions);
          }
          const samples = { strings: [], trees: [] };
          const elements = { strings: new Set(), trees: new Set() };
          for (let load = 0; load < loads; load++) {
            const order = load % 2 === 0 ? MODES : [...MODES].reverse();
            for (const mode of order) {
              const loaded = await measureLoad(browser, url(mode), app, conditions);
              samples[mode].push(loaded.readyAt);
              elements[mode].add(loaded.elements);
            }
          }
          // The same page, element for element, or the faster build would be rendering less.
          const [stringsCount] = [...elements.strings];
          const [treesCount] = [...elements.trees];
          const same = elements.strings.size === 1 && elements.trees.size === 1;
          if (!same || treesCount !== stringsCount) {
            throw new Error(`${app.name}: the builds render different pages (elements: strings ${[...elements.strings]}, trees ${[...elements.trees]})`);
          }
          const strings = summarize(samples.strings);
          const trees = summarize(samples.trees);
          report.runs.push({
            app: app.name,
            cpu,
            network,
            strings,
            trees,
            gainPercent: gainPercent(strings.median, trees.median),
            samples,
          });
          process.stderr.write(`${app.name} ${cpu}x ${network}: strings ${strings.median.toFixed(1)} ms, trees ${trees.median.toFixed(1)} ms\n`);
        }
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
