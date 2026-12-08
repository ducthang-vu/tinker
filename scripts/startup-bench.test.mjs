import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gainPercent, gzipSize, generateLargeApp, parseApps, renderReport, summarize } from "./startup-bench.mjs";

describe("summarize", () => {
  it("takes the middle of an odd number of samples", () => {
    assert.equal(summarize([5, 1, 3]).median, 3);
  });

  it("averages the two middle samples of an even number", () => {
    assert.equal(summarize([4, 1, 3, 2]).median, 2.5);
  });

  it("takes the 90th percentile by nearest rank, and the minimum", () => {
    const samples = Array.from({ length: 10 }, (_, index) => index + 1);
    assert.deepEqual(summarize(samples), { median: 5.5, p90: 9, min: 1, count: 10 });
  });

  it("does not change the list it is given", () => {
    const samples = [3, 1, 2];
    summarize(samples);
    assert.deepEqual(samples, [3, 1, 2]);
  });

  it("refuses an empty list", () => {
    assert.throws(() => summarize([]), /at least one sample/);
  });
});

describe("gainPercent", () => {
  it("is positive when the trees are faster", () => {
    assert.equal(gainPercent(50, 40), 20);
  });

  it("is negative when the trees are slower", () => {
    assert.equal(gainPercent(40, 50), -25);
  });
});

describe("gzipSize", () => {
  it("is smaller than the bytes for repetitive input", () => {
    const bytes = new TextEncoder()
      .encode("tinker ".repeat(1000));
    assert.ok(gzipSize(bytes) < bytes.length / 10);
  });
});

describe("generateLargeApp", () => {
  it("writes one widget file per count, and no more", () => {
    const files = [...generateLargeApp(3)
      .keys()].filter((file) => file.startsWith("src/widgets/"));
    assert.deepEqual(files, [
      "src/widgets/widget-0.ts",
      "src/widgets/widget-1.ts",
      "src/widgets/widget-2.ts",
    ]);
  });

  it("renders every widget in the root, then the ready element", () => {
    const app = generateLargeApp(2)
      .get("src/app.ts");
    assert.match(app, /<tk-widget-0><\/tk-widget-0>\n {6}<tk-widget-1><\/tk-widget-1>/);
    assert.match(app, /<\/main>\n {4}<div class="bench-ready"><\/div>/);
    assert.match(app, /imports: \[Widget0, Widget1\]/);
  });

  it("gives each widget its own selector and class", () => {
    const widget = generateLargeApp(4)
      .get("src/widgets/widget-3.ts");
    assert.match(widget, /selector: "tk-widget-3"/);
    assert.match(widget, /export class Widget3 /);
  });
});

describe("parseApps", () => {
  it("names the example app, which is in the repository", () => {
    const [app] = parseApps("basics");
    assert.equal(app.name, "basics");
    assert.equal(app.count, undefined);
    assert.ok(app.ready.includes("tk-counter"));
  });

  it("reads the widget count of a generated app", () => {
    const [app] = parseApps("large-50");
    assert.equal(app.count, 50);
    assert.deepEqual(app.ready, [".bench-ready"]);
  });

  it("refuses an unknown app, and a generated app with no widgets", () => {
    assert.throws(() => parseApps("other"), /Unknown app "other"/);
    assert.throws(() => parseApps("large-0"), /Unknown app "large-0"/);
  });
});

describe("renderReport", () => {
  it("gives the bundle sizes and one timing row per run", () => {
    const summary = { median: 10, p90: 12, min: 9, count: 30 };
    const text = renderReport({
      machine: { cpu: "cpu", cores: 4, platform: "linux", chromium: "1", node: "v22" },
      apps: [{ name: "basics", bundle: { strings: { raw: 100, gzip: 40 }, trees: { raw: 120, gzip: 45 } } }],
      runs: [{ app: "basics", cpu: 4, network: "none", strings: summary, trees: { ...summary, median: 8, p90: 9 }, gainPercent: 20 }],
    });
    assert.match(text, /\| basics \| 100 \/ 40 B \| 120 \/ 45 B \| 5 B \|/);
    assert.match(text, /\| basics \| 4x \| none \| 10\.0 ms \(12\.0\) \| 8\.0 ms \(9\.0\) \| 20\.0 % \| 30 \|/);
  });
});
