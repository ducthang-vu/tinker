// Measures how fast the example app, served with server rendering, responds: how long a page takes
// to show the server's HTML, and how long until the browser has taken it over, which is when the
// page responds to the user (#432).
//
// The browser hydrates the server's page: it adopts the server's nodes, and removes the region
// marks (<!--[-->) once its first render has settled. Where the two renders differ, it renders
// the page again off screen and swaps it in; such a load is counted as a fallback.
//
// Each page is loaded `--runs` times, each in a new browser context (nothing cached), and the
// median of each measurement is printed. `--cpu` slows the browser's CPU down by that factor, as a
// slower device would be. Start the server first, then run it:
//
//   npm run build:ssr && npm run preview:ssr      (in another terminal)
//   node scripts/measure-ssr.ts --runs 10 --cpu 4
//
// Measured, in milliseconds from the start of the navigation:
// - shown:  the first contentful paint, the server's HTML on screen;
// - ready:  the browser has taken the page over (hydrated, or swapped after a fallback);
// - script: the time the browser spent running scripts, up to `ready`.
// And `fallbacks`: how many loads fell back to render-and-swap.

import { parseArgs } from "node:util";
import { chromium, type Browser } from "@playwright/test";

/** The pages measured: the examples, a lazy route, the large API reference, and a locale. */
const PAGES = ["/", "/guides", "/api", "/it/guides"];

/** One load of one page. */
export interface Sample {
  readonly shown: number;
  readonly ready: number;
  readonly script: number;
  /** Whether the hydration failed, and the page was swapped. */
  readonly fellBack: boolean;
}

/** The loads of one page: the median of each measurement, and the fallbacks counted. */
export interface Summary {
  readonly shown: number;
  readonly ready: number;
  readonly script: number;
  readonly fallbacks: number;
}

/** The measurements in milliseconds, by name, in the order they are printed. */
const MEASUREMENTS = ["shown", "ready", "script"] as const;

/**
 * The median of `values`: the middle value, or the mean of the two middle ones.
 *
 * @param values The values, in any order; at least one.
 * @returns Their median.
 */
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/**
 * The median of each measurement over `samples`, rounded to the millisecond, and the number of
 * loads that fell back.
 *
 * @param samples The loads of one page; at least one.
 * @returns The page's summary.
 */
export function summarize(samples: readonly Sample[]): Summary {
  const of = (name: (typeof MEASUREMENTS)[number]) =>
    Math.round(median(samples.map((sample) => sample[name])));
  return {
    shown: of("shown"),
    ready: of("ready"),
    script: of("script"),
    fallbacks: samples.filter((sample) => sample.fellBack).length,
  };
}

/** One row of the table: a page's path and its summary. */
export interface Row {
  readonly page: string;
  readonly summary: Summary;
}

/**
 * A Markdown table of each page's summary, one row per page.
 *
 * @param rows Each page's path and its summary.
 * @returns The table.
 */
export function table(rows: readonly Row[]): string {
  const header = `| page | ${MEASUREMENTS.join(" | ")} | fallbacks |`;
  const rule = `|${" --- |".repeat(MEASUREMENTS.length + 2)}`;
  const lines = rows.map(({ page, summary }) =>
    `| \`${page}\` | ${MEASUREMENTS.map((name) => `${summary[name]} ms`)
      .join(" | ")} | ${summary.fallbacks} |`);
  return [header, rule, ...lines].join("\n");
}

/**
 * Runs in the page before its scripts, and records in `window.__takeover`:
 * - `ready`: when the browser has taken the page over: the last region mark removed (the
 *   hydration has ended), or, after a fallback, the swap (the root's host shown again);
 * - `fellBack`: whether the root's host was hidden, as render-and-swap hides it.
 */
function watchTakeover(): void {
  const state: { ready?: number; fellBack: boolean } = { fellBack: false };
  Object.assign(window, { __takeover: state });
  /** The region marks in the server's page, counted once the HTML is parsed. */
  let marks = Number.NaN;
  let removed = 0;
  document.addEventListener("readystatechange", () => {
    if (document.readyState !== "interactive") {
      return;
    }
    const host = document.querySelector("tk-app");
    const walker = document.createTreeWalker(host ?? document, NodeFilter.SHOW_COMMENT);
    marks = 0;
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      marks += (node as Comment).data === "[" ? 1 : 0;
    }
  });
  new MutationObserver((records) => {
    const now = performance.now();
    for (const record of records) {
      if (record.type === "attributes") {
        const host = record.target as Element;
        if (host.hasAttribute("hidden")) {
          state.fellBack = true;
        } else if (state.fellBack) {
          state.ready ??= now;
        }
        continue;
      }
      record.removedNodes.forEach((node) => {
        removed += node.nodeType === Node.COMMENT_NODE && (node as Comment).data === "[" ? 1 : 0;
      });
    }
    if (!state.fellBack && removed === marks) {
      state.ready ??= now;
    }
  })
    .observe(document, {
      attributes: true,
      attributeFilter: ["hidden"],
      childList: true,
      subtree: true,
    });
}

/**
 * Loads `url` once, in a new context, and measures it.
 *
 * @param browser The browser.
 * @param url The page's URL.
 * @param cpu The CPU slowdown factor (1: none).
 * @returns The page's measurements.
 */
async function measure(browser: Browser, url: string, cpu: number): Promise<Sample> {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await cdp.send("Performance.enable");
    await page.addInitScript(watchTakeover);
    await page.goto(url);
    await page.waitForFunction(() =>
      (window as unknown as { __takeover: { ready?: number } }).__takeover.ready !== undefined,
    undefined, { timeout: 30_000 });
    const times = await page.evaluate(() => ({
      takeover: (window as unknown as { __takeover: { ready: number; fellBack: boolean } })
        .__takeover,
      shown: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? Number.NaN,
    }));
    const { metrics } = await cdp.send("Performance.getMetrics");
    const script = metrics.find((metric) => metric.name === "ScriptDuration")?.value ?? Number.NaN;
    return {
      shown: times.shown,
      ready: times.takeover.ready,
      script: script * 1000,
      fellBack: times.takeover.fellBack,
    };
  } finally {
    await context.close();
  }
}

/**
 * Measures every page `runs` times against the server at `base`, and prints the medians.
 *
 * @param base The server's URL, such as `http://localhost:4174`.
 * @param runs How many times each page is loaded.
 * @param cpu The CPU slowdown factor.
 */
async function main(base: string, runs: number, cpu: number): Promise<void> {
  const browser = await chromium.launch();
  try {
    const rows = [];
    for (const path of PAGES) {
      const samples: Sample[] = [];
      for (let run = 0; run < runs; run += 1) {
        samples.push(await measure(browser, new URL(path, base).href, cpu));
      }
      rows.push({ page: path, summary: summarize(samples) });
    }
    console.log(`Medians of ${runs} loads per page, CPU slowed down ${cpu}x:\n`);
    console.log(table(rows));
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === import.meta.filename) {
  const { values } = parseArgs({
    options: {
      url: { type: "string", default: "http://localhost:4174" },
      runs: { type: "string", default: "10" },
      cpu: { type: "string", default: "1" },
    },
  });
  await main(values.url, Number(values.runs), Number(values.cpu));
}
