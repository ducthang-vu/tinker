// The router's test helpers, for app tests: routes over an in-memory location, and a harness that
// navigates a fixture of `@tinker/testing` and reads what it shows.

export {
  memoryLocation,
  MemoryTitle,
  MemoryViewport,
  provideTestRoutes,
  RouterTestingHarness,
} from "../lib/testing/harness.ts";
export type { MemoryLocation, TestRoutesOptions } from "../lib/testing/harness.ts";
export { nested } from "../lib/destination/test-builder.ts";
