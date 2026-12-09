// A block of code in a guide. Its text is given as data and shown as written: a sample may hold
// braces, or an @ sign, without the template reading them.

import { Component, input } from "@tinker/core";

@Component({
  selector: "tk-code-block",
  template: `<pre class="code"><code>{{ code() }}</code></pre>`,
})
export class CodeBlock {
  /** The text of the block, shown in a monospace box, with its line breaks. */
  readonly code = input.optional("");
}
