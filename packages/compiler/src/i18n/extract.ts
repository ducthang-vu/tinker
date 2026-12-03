// Extraction: the messages of a source file, from the templates of its components. A template
// given by a constant of the same file is read; one given by a constant of another file, or by a
// `templateUrl`, is not read yet, so its messages are not extracted.

import { readSource } from "../declarations.ts";
import { type Message, processMarkers } from "./markers.ts";

/**
 * The messages of the component templates in a source file.
 *
 * @param code The file's source.
 * @param filename The file's name, for the parser.
 * @returns The messages, in the order of the file.
 * @throws If a marker in a template is wrong (see processMarkers).
 */
export function messagesOfSource(code: string, filename: string): Message[] {
  return readSource(code, filename).declarations.flatMap((declaration) =>
    declaration.kind === "component" && declaration.template !== undefined
      ? processMarkers(declaration.template.text).messages
      : []);
}
