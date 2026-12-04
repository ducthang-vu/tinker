// Extraction: the messages of a source file, from the templates of its components: an inline
// template, a template given by a constant (of this file or of another, read through the same
// resolution the build uses), or a `templateUrl` HTML file next to the source.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { constantValue, type ImportResolver, readSource } from "../declarations.ts";
import { type Message, processMarkers } from "./markers.ts";

/**
 * The messages of the component templates in a source file.
 *
 * @param code The file's source.
 * @param filename The file's name: a `templateUrl` is read next to it, and an imported
 *   template constant is resolved from it.
 * @param host Resolves the imports of the file, as the build does.
 * @returns The messages, in the order of the file.
 * @throws If a marker in a template is wrong (see processMarkers), or a `templateUrl` file
 *   cannot be read.
 */
export async function messagesOfSource(
  code: string,
  filename: string,
  host: ImportResolver,
): Promise<Message[]> {
  const source = readSource(code, filename);
  const messages: Message[] = [];
  for (const declaration of source.declarations) {
    if (declaration.kind !== "component") {
      continue;
    }
    if (declaration.template !== undefined) {
      messages.push(...processMarkers(declaration.template.text).messages);
      continue;
    }
    if (declaration.templateRef !== undefined) {
      // A constant that cannot be read is not compiled by the build either, so it has no messages.
      const text = await constantValue(declaration.templateRef.name, source, filename, host);
      if (text !== undefined) {
        messages.push(...processMarkers(text).messages);
      }
      continue;
    }
    const url = declaration.templateUrl?.urls?.[0];
    if (url === undefined || declaration.templateUrl?.isList) {
      continue;
    }
    const path = resolve(dirname(filename), url);
    let html: string;
    try {
      html = readFileSync(path, "utf8");
    } catch (error) {
      throw new Error(`${declaration.name}: cannot read templateUrl "${url}": ${(error as Error).message}`);
    }
    messages.push(...processMarkers(html).messages);
  }
  return messages;
}
