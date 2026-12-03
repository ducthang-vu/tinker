// Extraction: the messages of a source file, from the templates of its components: an inline
// template, a template given by a constant of the same file, or a `templateUrl` HTML file next to
// the source. A template given by a constant of another file is not read yet, so its messages are
// not extracted.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { readSource } from "../declarations.ts";
import { type Message, processMarkers } from "./markers.ts";

/**
 * The messages of the component templates in a source file.
 *
 * @param code The file's source.
 * @param filename The file's name: a `templateUrl` is read next to it.
 * @returns The messages, in the order of the file.
 * @throws If a marker in a template is wrong (see processMarkers), or a `templateUrl` file
 *   cannot be read.
 */
export function messagesOfSource(code: string, filename: string): Message[] {
  return readSource(code, filename).declarations.flatMap((declaration) => {
    if (declaration.kind !== "component") {
      return [];
    }
    if (declaration.template !== undefined) {
      return processMarkers(declaration.template.text).messages;
    }
    const url = declaration.templateUrl?.urls?.[0];
    if (url === undefined || declaration.templateUrl?.isList) {
      return [];
    }
    const path = resolve(dirname(filename), url);
    let html: string;
    try {
      html = readFileSync(path, "utf8");
    } catch (error) {
      throw new Error(`${declaration.name}: cannot read templateUrl "${url}": ${(error as Error).message}`);
    }
    return processMarkers(html).messages;
  });
}
