// Where development-mode warnings go, for code with no injector to ask: the signal layer. The
// view's warnings go through its DEV_WARNING token, and `bootstrap` sets a sink here to the same
// place (its `onWarning`, or console.warn), so a signal's warning reaches the same callback.
// The sinks form a stack: the newest one receives warnings, and each one is removed by its own
// restore function, so apps can be destroyed in any order. Not re-exported from the public API.

/** Receives one development-mode warning. */
export type WarningSink = (message: string) => void;

/** One sink on the stack. Each entry is its own object, so the same function can be set twice. */
interface SinkEntry {
  readonly sink: WarningSink;
}

/** The sinks set and not yet restored, oldest first. */
const stack: SinkEntry[] = [];

/**
 * Sends a development-mode warning to the newest sink, or to console.warn when none is set.
 *
 * @param message The warning.
 */
export function devWarning(message: string): void {
  const newest = stack[stack.length - 1];
  if (newest === undefined) {
    console.warn(message);
  } else {
    newest.sink(message);
  }
}

/**
 * Makes `next` the sink of development-mode warnings, on top of the sinks already set.
 *
 * @param next The sink to receive warnings until it is restored.
 * @returns A function that removes this sink from the stack. Once it has run, calling it again
 *   does nothing. Sinks set after this one are not affected, whichever order they are removed in.
 */
export function setDevWarningSink(next: WarningSink): () => void {
  const entry: SinkEntry = { sink: next };
  stack.push(entry);
  return () => {
    const at = stack.indexOf(entry);
    if (at !== -1) {
      stack.splice(at, 1);
    }
  };
}
