// Gives @tinker/testing the Vitest run's afterEach, and whether a test is running, so that a
// fixture `cleanup()` would destroy at the wrong time is refused when it is built (TestBed.build).
//
// Sets how many runs each property-based test makes: PROPERTY_RUNS when it is set, else 200. The
// checks of a pull request set fewer; main and local runs make the full number. A test sets only
// its seed, so a shorter run checks the first cases of the full one, in the same order.

import fc from "fast-check";
import { afterEach, expect, onTestFinished } from "vitest";
import { registerRunner } from "@tinker/testing";

registerRunner({
  afterEach,
  inTest: () => expect.getState().currentTestName !== undefined,
  onTestFinished,
});

/** The runs of a property-based test, when PROPERTY_RUNS is not set. */
const FULL_PROPERTY_RUNS = 200;

/**
 * The runs each property-based test makes.
 *
 * @param setting The value of PROPERTY_RUNS, if it is set.
 * @returns The number of runs: the setting, or the full number when it is unset or empty.
 * @throws {Error} When the setting is not a whole number of at least 1.
 */
function propertyRuns(setting: string | undefined): number {
  if (setting === undefined || setting === "") {
    return FULL_PROPERTY_RUNS;
  }
  const runs = Number(setting);
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error(`PROPERTY_RUNS must be a whole number of at least 1, not "${setting}"`);
  }
  return runs;
}

fc.configureGlobal({ numRuns: propertyRuns(process.env.PROPERTY_RUNS) });
