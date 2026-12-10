import { describe, expect, test } from "vitest";
import { parseHTML } from "linkedom";
import { inject, InjectionToken, provide } from "../di/index.ts";
import { Component } from "./internal/authoring/decorators.ts";
import { renderToString } from "./render-to-string.ts";

/** A server's document for a request, parsed with linkedom from the app's page. */
function page(html: string): Document {
  return parseHTML(html).document as unknown as Document;
}

const appPage = "<!doctype html><html><head><title>Todos</title></head>"
  + "<body><tk-app></tk-app></body></html>";

@Component({ selector: "tk-item", template: "<li>{{ label }}</li>", styles: "li { color: red }" })
class Item {
  label = "item";
}

@Component({
  selector: "tk-app",
  template: "<h1>{{ title }}</h1><ul><tk-item></tk-item><tk-item></tk-item></ul>",
  imports: [Item],
})
class App {
  title = "Hello";
}

describe("renderToString, over a linkedom document", () => {
  test("renders the root into its host, and returns the document with its doctype", () => {
    const html = renderToString(App, { document: page(appPage) });
    expect(html.startsWith("<!DOCTYPE html><html>"))
      .toBe(true);
    expect(html)
      .toContain("<title>Todos</title>");
    expect(html)
      .toContain("Hello</h1>");
    expect(html.match(/item<\/li>/g))
      .toHaveLength(2);
  });

  test("puts each component's styles in the head once", () => {
    const html = renderToString(App, { document: page(appPage) });
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head.match(/<style/g))
      .toHaveLength(1);
    expect(head)
      .toContain("color: red");
  });

  test("gives the app its providers, as bootstrap does", () => {
    const GREETING = new InjectionToken<string>("GREETING");
    @Component({ selector: "tk-app", template: "<p>{{ greeting }}</p>" })
    class Greeter {
      greeting = inject(GREETING);
    }
    const html = renderToString(Greeter, {
      document: page(appPage),
      providers: [provide(GREETING, { useValue: "Bonjour" })],
    });
    expect(html)
      .toContain("Bonjour</p>");
  });

  test("returns a document with no doctype as it is", () => {
    const html = renderToString(App, { document: page("<html><body><tk-app></tk-app></body></html>") });
    expect(html.startsWith("<html>"))
      .toBe(true);
  });

  test("throws when the page has no element for the root", () => {
    expect(() => renderToString(App, { document: page("<!doctype html><html><body></body></html>") }))
      .toThrow("No host element matches \"tk-app\"");
  });
});
