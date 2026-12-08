// Where development warnings go from modules that have no injector to ask, such as signals: a
// signal set to the object it already holds warns, and has no way to read DEV_WARNING. The engine
// sets the sink to the app's DEV_WARNING when it starts, and restores the previous one when it is
// destroyed. Until an engine does, the sink is console.warn.

/** Where a development warning goes. */
export type DevWarningSink = (message: string) => void;

let sink: DevWarningSink = (message) => console.warn(message);

/**
 * Send the development warnings of modules with no injector to `next`.
 *
 * @param next The sink, usually the app's DEV_WARNING.
 * @returns A function that restores the sink before this call. It does nothing when another
 *   sink was set after this one, so engines should be destroyed in the reverse order of their
 *   creation.
 */
export function setDevWarningSink(next: DevWarningSink): () => void {
  const previous = sink;
  sink = next;
  return () => {
    if (sink === next) {
      sink = previous;
    }
  };
}

/**
 * Send a development warning to the current sink.
 *
 * @param message The warning.
 */
export function devWarn(message: string): void {
  sink(message);
}
