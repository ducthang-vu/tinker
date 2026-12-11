// Measures render-and-swap on the example app served with server rendering: how long a page takes
// to show the server's HTML, and how long until the browser's own render has replaced it, which is
// when the page responds to the user. It is the baseline hydration is measured against (#432).
//
// Each page is loaded `--runs` times, each in a new browser context (nothing cached), and the
// median of each measurement is printed. `--cpu` slows the browser's CPU down by that factor, as a
// slower device would be. Start the server first, then run it:
//
//   npm run build:ssr && npm run preview:ssr      (in another terminal)
//   node scripts/measure-ssr.ts --runs 10 --cpu 4
//
// Measured, in milliseconds from the start of the navigation:
// - shown:   the first contentful paint, the server's HTML on screen;
// - swapped: the browser's render is on screen and the server's copy is gone;
// - hidden:  how long the browser's render was built off screen (from bootstrap to the swap);
// - script:  the time the browser spent running scripts, up to the swap.

import { parseArgs } from "node:util";
import { chromium, type Browser } from "@playwright/test";

/** The pages measured: the examples, a lazy route, the large API reference, and a locale. */
const PAGES = ["/", "/guides", "/api", "/it/guides"];

/** One load of one page. */
export interface Sample {
  readonly shown: number;
  readonly swapped: number;
  readonly hidden: number;
  readonly script: number;
}

/** The measurements of a sample, by name, in the order they are printed. */
const MEASUREMENTS: readonly (keyof Sample)[] = ["shown", "swapped", "hidden", "script"];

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
 * The median of each measurement over `samples`, rounded to the millisecond.
 *
 * @param samples The loads of one page; at least one.
 * @returns The median of each measurement.
 */
export function summarize(samples: readonly Sample[]): Sample {
  const of = (name: keyof Sample) => Math.round(median(samples.map((sample) => sample[name])));
  return { shown: of("shown"), swapped: of("swapped"), hidden: of("hidden"), script: of("script") };
}

/**
 * A Markdown table of the medians of each page, one row per page.
 *
 * @param rows Each page's path and its medians.
 * @returns The table.
 */
export function table(rows: readonly { readonly page: string; readonly sample: Sample }[]): string {
  const header = `| page | ${MEASUREMENTS.join(" | ")} |`;
  const rule = `|${" --- |".repeat(MEASUREMENTS.length + 1)}`;
  const lines = rows.map(({ page, sample }) =>
    `| \`${page}\` | ${MEASUREMENTS.map((name) => `${sample[name]} ms`)
      .join(" | ")} |`);
  return [header, rule, ...lines].join("\n");
}

/**
 * Runs in the page before its scripts: records when the root's host is hidden (bootstrap starts
 * the browser's render off screen) and when it is shown again (the swap), in `window.__swap`.
 */
function watchSwap(): void {
  const times: { start?: number; end?: number } = {};
  Object.assign(window, { __swap: times });
  new MutationObserver((records) => {
    for (const record of records) {
      const host = record.target as Element;
      if (host.tagName === "TK-APP" && record.attributeName === "hidden") {
        const now = performance.now();
        if (host.hasAttribute("hidden")) {
          times.start ??= now;
        } else {
          times.end ??= now;
        }
      }
    }
  })
    .observe(document, { attributes: true, attributeFilter: ["hidden"], subtree: true });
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
    await page.addInitScript(watchSwap);
    await page.goto(url);
    await page.waitForFunction(() =>
      (window as unknown as { __swap: { end?: number } }).__swap.end !== undefined, undefined, {
      timeout: 30_000,
    });
    const times = await page.evaluate(() => ({
      swap: (window as unknown as { __swap: { start: number; end: number } }).__swap,
      shown: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? Number.NaN,
    }));
    const { metrics } = await cdp.send("Performance.getMetrics");
    const script = metrics.find((metric) => metric.name === "ScriptDuration")?.value ?? Number.NaN;
    return {
      shown: times.shown,
      swapped: times.swap.end,
      hidden: times.swap.end - times.swap.start,
      script: script * 1000,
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
      rows.push({ page: path, sample: summarize(samples) });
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
