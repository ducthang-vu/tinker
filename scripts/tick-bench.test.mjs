import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateTickApp, parseScenarios, renderReport, SCENARIOS } from "./tick-bench.mjs";

describe("parseScenarios", () => {
  it("reads a comma-separated list of scenarios", () => {
    assert.deepEqual(parseScenarios("bindings, deep-tree"), ["bindings", "deep-tree"]);
  });

  it("refuses an unknown scenario, naming the known ones", () => {
    assert.throws(() => parseScenarios("bindings,nope"), /Unknown scenario "nope": use bindings, /);
  });
});

describe("generateTickApp", () => {
  const files = generateTickApp("/repo/packages/core/src/view/internal/tokens.ts");

  it("writes the page, the harness and the scenarios", () => {
    assert.deepEqual([...files.keys()].sort(), ["index.html", "src/main.ts", "src/scenarios.ts"]);
  });

  it("imports the tick scheduler's token from the path it is given", () => {
    assert.match(files.get("src/main.ts"), /import \{ TICK_SCHEDULER \} from "\/repo\/packages\/core\/src\/view\/internal\/tokens\.ts";/);
  });

  it("writes each scenario's template out, at its size", () => {
    const source = files.get("src/scenarios.ts");
    assert.equal(source.split("<span>{{ n() }}</span>").length - 1, SCENARIOS["bindings"].size);
    assert.match(source, new RegExp(`selector: "tk-level-${SCENARIOS["deep-tree"].size - 1}"`));
    assert.doesNotMatch(source, new RegExp(`selector: "tk-level-${SCENARIOS["deep-tree"].size}"`));
    for (const name of Object.keys(SCENARIOS)) {
      assert.match(source, new RegExp(`"${name}": \\{\\n    type:`));
    }
  });

  it("keeps the deep tree under core's limit of 100 nested components", () => {
    assert.ok(SCENARIOS["deep-tree"].size < 100);
  });
});

describe("renderReport", () => {
  it("writes one row per scenario and slowdown, and describes each scenario once", () => {
    const report = renderReport({
      machine: { cpu: "CPU", cores: 4, platform: "linux", chromium: "1.0", node: "v22" },
      runs: [
        { scenario: "bindings", cpu: 1, median: 0.75, p90: 1.6, min: 0.4, count: 30 },
        { scenario: "bindings", cpu: 4, median: 2.3, p90: 4.8, min: 1.3, count: 30 },
      ],
    });
    assert.match(report, /\| bindings \| 1x \| 0\.75 \| 1\.60 \| 0\.40 \| 30 \|/);
    assert.match(report, /\| bindings \| 4x \| 2\.30 \| 4\.80 \| 1\.30 \| 30 \|/);
    assert.equal(report.split("- `bindings`:").length - 1, 1);
  });
});
