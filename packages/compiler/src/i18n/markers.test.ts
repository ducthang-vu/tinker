import { describe, expect, test } from "vitest";
import { attributeRange, messageId, parseMarker, partsOf, processMarkers, messageTextOf } from "./markers.ts";
import type { Part } from "./markers.ts";

const text = (value: string): Part => ({ kind: "text", value });
const placeholder = (expression: string): Part => ({ kind: "placeholder", expression });

describe("partsOf", () => {
  test("splits text around each interpolation", () => {
    expect(partsOf("Hello {{ name() }}!"))
      .toEqual([
        text("Hello "),
        placeholder("name()"),
        text("!"),
      ]);
  });

  test("gives no parts for empty text, and one text part for text without placeholders", () => {
    expect(partsOf(""))
      .toEqual([]);
    expect(partsOf("Save"))
      .toEqual([text("Save")]);
  });

  test("gives placeholders next to each other, and at the start", () => {
    expect(partsOf("{{ a }}{{b}}"))
      .toEqual([placeholder("a"), placeholder("b")]);
  });
});

describe("messageTextOf and messageId", () => {
  test("writes the text with its placeholders as written", () => {
    expect(messageTextOf([text("Hi "), placeholder("n")]))
      .toBe("Hi {{ n }}");
  });

  test("hashes the meaning and the text, so the same text with another meaning has another id", () => {
    const parts = [text("Save")];
    expect(messageId("", parts))
      .toBe(messageId("", parts));
    expect(messageId("verb", parts)).not.toBe(messageId("noun", parts));
    expect(messageId("", parts))
      .toMatch(/^[0-9a-f]{16}$/);
  });
});

describe("parseMarker", () => {
  test("reads meaning, description and id, each optional", () => {
    expect(parseMarker("verb|checkout button@@checkout.save"))
      .toEqual({
        meaning: "verb",
        description: "checkout button",
        id: "checkout.save",
      });
    expect(parseMarker("a note"))
      .toEqual({ meaning: "", description: "a note" });
    expect(parseMarker(""))
      .toEqual({ meaning: "", description: "" });
    expect(parseMarker("verb|@@x"))
      .toEqual({ meaning: "verb", description: "", id: "x" });
    expect(parseMarker("|shown@@x"))
      .toEqual({ meaning: "", description: "shown", id: "x" });
  });

  test("refuses an empty id", () => {
    expect(() => parseMarker("note@@"))
      .toThrow("the id after \"@@\" is empty");
  });
});

describe("attributeRange", () => {
  test("finds the attribute, with the space before it, and its value", () => {
    const tag = "<a href=\"/x\" i18n=\"note\" class=y>";
    const range = attributeRange(tag, "i18n")!;
    expect(tag.slice(range.start, range.end))
      .toBe(" i18n=\"note\"");
  });

  test("is undefined when the tag has no such attribute", () => {
    expect(attributeRange("<a b>", "i18n"))
      .toBeUndefined();
    expect(attributeRange("<a/>", "i18n"))
      .toBeUndefined();
    expect(attributeRange("<a b=\"x\"", "i18n"))
      .toBeUndefined();
  });
});

describe("processMarkers", () => {
  test("a template with no markers is unchanged, with no messages", () => {
    expect(processMarkers("<p>Hi</p>"))
      .toEqual({ template: "<p>Hi</p>", messages: [], missing: [] });
  });

  test("extracts the message of a marked element and removes its attribute", () => {
    const result = processMarkers("<button i18n=\"verb|checkout button@@checkout.save\">Save</button>");
    expect(result.template)
      .toBe("<button>Save</button>");
    expect(result.messages)
      .toEqual([{
        id: "checkout.save",
        meaning: "verb",
        description: "checkout button",
        parts: [text("Save")],
      }]);
  });

  test("an interpolation in a marked element is a placeholder in its message", () => {
    const result = processMarkers("<p i18n>Hello {{ name() }}!</p>");
    expect(result.messages[0]!.parts)
      .toEqual([text("Hello "), placeholder("name()"), text("!")]);
    expect(result.template)
      .toBe("<p>Hello {{ name() }}!</p>");
  });

  test("removes only the i18n attribute, whatever the other attributes and quotes are", () => {
    const result = processMarkers("<a title=\"i18n here\" href=\"/x\" i18n='note' class=\"y\">Go</a>");
    expect(result.template)
      .toBe("<a title=\"i18n here\" href=\"/x\" class=\"y\">Go</a>");
  });

  test("removes an unquoted i18n attribute", () => {
    expect(processMarkers("<a i18n=note href=/x>Go</a>").template)
      .toBe("<a href=/x>Go</a>");
  });

  test("removes an i18n attribute written without a value", () => {
    expect(processMarkers("<a href=\"/x\" i18n>Go</a>").template)
      .toBe("<a href=\"/x\">Go</a>");
  });

  test("finds marked elements inside other elements", () => {
    const result = processMarkers("<div><span i18n=\"x\">A</span><span i18n=\"y\">B</span></div>");
    expect(result.messages.map((message) => message.id))
      .toEqual([
        messageId("", [text("A")]),
        messageId("", [text("B")]),
      ]);
  });

  test("replaces the text with a translation, placeholders included, and reports none missing", () => {
    const translations = new Map<string, readonly Part[]>([
      [messageId("", [text("Hello "), placeholder("name()"), text("!")]), [
        text("Bonjour "),
        placeholder("name()"),
        text(" !"),
      ]],
    ]);
    const result = processMarkers("<p i18n>Hello {{ name() }}!</p>", translations);
    expect(result.template)
      .toBe("<p>Bonjour {{ name() }} !</p>");
    expect(result.missing)
      .toEqual([]);
  });

  test("keeps the source text of a message with no translation, and reports it", () => {
    const result = processMarkers("<button i18n=\"@@save\">Save</button>", new Map());
    expect(result.template)
      .toBe("<button>Save</button>");
    expect(result.missing)
      .toEqual(["save"]);
  });

  test("writes a translation's & and < as entities, so the template parses", () => {
    const translations = new Map<string, readonly Part[]>([["x", [text("a < b & c")]]]);
    const result = processMarkers("<p i18n=\"@@x\">A</p>", translations);
    expect(result.template)
      .toBe("<p>a &lt; b &amp; c</p>");
  });

  test("a translation may move its placeholders, but not change them", () => {
    const translations = new Map<string, readonly Part[]>([
      ["x", [placeholder("b"), text(" then "), placeholder("a")]],
    ]);
    const result = processMarkers("<p i18n=\"@@x\">{{ a }} and {{ b }}</p>", translations);
    expect(result.template)
      .toBe("<p>{{ b }} then {{ a }}</p>");
  });

  test("refuses a translation with other placeholders than its source", () => {
    const translations = new Map<string, readonly Part[]>([["x", [text("Bonjour")]]]);
    expect(() => processMarkers("<p i18n=\"@@x\">Hi {{ name }}</p>", translations))
      .toThrow("The translation of \"x\" has the placeholders [], but its source has [\"name\"]");
  });

  test("refuses an i18n element with no text", () => {
    expect(() => processMarkers("<p i18n></p>"))
      .toThrow("<p> has an i18n attribute but no text");
  });

  test("refuses an inline element that holds an element", () => {
    expect(() => processMarkers("<p i18n>Hi <b><i>there</i></b></p>"))
      .toThrow("<b> is in a message and holds an element");
  });

  test("refuses an inline element with no text, or with an i18n marker", () => {
    expect(() => processMarkers("<p i18n>a<br>b</p>"))
      .toThrow("<br> is in a message with no text");
    expect(() => processMarkers("<p i18n>a <b i18n=\"x\">b</b></p>"))
      .toThrow("<b> is in a message, so it cannot have an i18n marker");
  });

  test("refuses two different texts with one id", () => {
    expect(() => processMarkers("<p i18n=\"@@x\">A</p><p i18n=\"@@x\">B</p>"))
      .toThrow("the id \"x\" is used for two different texts");
  });

  test("accepts two elements with one id and one text", () => {
    const result = processMarkers("<p i18n=\"@@x\">A</p><p i18n=\"@@x\">A</p>");
    expect(result.messages)
      .toHaveLength(1);
  });

  test("a template that does not parse is returned as it is, with no messages", () => {
    expect(processMarkers("<p i18n>Hi <b>"))
      .toEqual({ template: "<p i18n>Hi <b>", messages: [], missing: [] });
  });

  describe("i18n-<name> attributes", () => {
    test("the value of the attribute is a message, and its marker is removed", () => {
      const result = processMarkers(`<img i18n-alt="@@photo" alt="Photo of the office">`);
      expect(result.template)
        .toBe(`<img alt="Photo of the office">`);
      expect(result.messages.map((message) => message.id))
        .toEqual(["photo"]);
      expect(result.messages[0]!.parts)
        .toEqual([text("Photo of the office")]);
    });

    test("a translation replaces the value of the attribute, and reports none missing", () => {
      const translations = new Map<string, readonly Part[]>([["photo", [text("Photo du bureau")]]]);
      const result = processMarkers(`<img alt="Photo of the office" i18n-alt="@@photo">`, translations);
      expect(result.template)
        .toBe(`<img alt="Photo du bureau">`);
      expect(result.missing)
        .toEqual([]);
    });

    test("a translation's & and \" are written as entities, so the template parses", () => {
      const translations = new Map<string, readonly Part[]>([["x", [text(`Tom & "Jerry"`)]]]);
      const result = processMarkers(`<a i18n-title="@@x" title="Tom and Jerry">Go</a>`, translations);
      expect(result.template)
        .toBe(`<a title="Tom &amp; &quot;Jerry&quot;">Go</a>`);
    });

    test("an attribute message with no translation keeps its source value, and is reported", () => {
      const result = processMarkers(`<img i18n-alt="@@photo" alt="Photo">`, new Map());
      expect(result.template)
        .toBe(`<img alt="Photo">`);
      expect(result.missing)
        .toEqual(["photo"]);
    });

    test("an element can mark its text and an attribute", () => {
      const translations = new Map<string, readonly Part[]>([
        ["save", [text("Enregistrer")]],
        ["tip", [text("Sauver")]],
      ]);
      const result = processMarkers(
        `<button i18n="@@save" i18n-title="@@tip" title="Save">Save</button>`,
        translations,
      );
      expect(result.template)
        .toBe(`<button title="Sauver">Enregistrer</button>`);
    });

    test("an attribute message without an id gets the hash of its meaning and text", () => {
      const result = processMarkers(`<img i18n-alt="Photo" alt="Photo of the office">`);
      expect(result.messages[0]!.id)
        .toBe(messageId("", [text("Photo of the office")]));
    });

    test("an attribute message can be marked with meaning and description", () => {
      const result = processMarkers(`<img i18n-alt="greeting|a photo@@photo" alt="Photo">`);
      expect(result.messages[0]!.meaning)
        .toBe("greeting");
      expect(result.messages[0]!.description)
        .toBe("a photo");
    });

    test("an attribute message is not interpolated, so it cannot hold a placeholder", () => {
      expect(() => processMarkers(`<img i18n-alt="@@photo" alt="Photo of {{ name() }}">`))
        .toThrow("alt holds {{ }}, which an attribute cannot: bind it with [alt]");
    });

    test("refuses an i18n-<name> attribute with no static attribute of that name", () => {
      expect(() => processMarkers(`<img i18n-alt="@@photo" [alt]="photo()">`))
        .toThrow("<img>: i18n-alt needs a static alt attribute");
    });

    test("refuses an i18n-<name> attribute with an empty value", () => {
      expect(() => processMarkers(`<img i18n-alt="@@photo" alt="">`))
        .toThrow("<img>: alt has no text to translate");
    });

    test("refuses an i18n-<name> attribute that names no attribute", () => {
      expect(() => processMarkers(`<img i18n-="x" alt="Photo">`))
        .toThrow("<img>: \"i18n-\" names no attribute");
    });

    test("refuses a translation of an attribute with placeholders", () => {
      const translations = new Map<string, readonly Part[]>([["photo", [placeholder("name()")]]]);
      expect(() => processMarkers(`<img i18n-alt="@@photo" alt="Photo">`, translations))
        .toThrow("The translation of \"photo\" has the placeholders");
    });

    test("refuses two attribute messages with one id and different texts", () => {
      expect(() => processMarkers(`<img i18n-alt="@@x" alt="A"><img i18n-alt="@@x" alt="B">`))
        .toThrow("the id \"x\" is used for two different texts");
    });

    test("an attribute of a self-closing element is marked too", () => {
      const translations = new Map<string, readonly Part[]>([["photo", [text("Photo")]]]);
      const result = processMarkers(`<img i18n-alt="@@photo" alt="Picture"/>`, translations);
      expect(result.template)
        .toBe(`<img alt="Photo"/>`);
    });

    test("finds an attribute marker inside an element that has no text marker", () => {
      const result = processMarkers(`<div><img i18n-alt="@@photo" alt="Photo"></div>`);
      expect(result.messages.map((message) => message.id))
        .toEqual(["photo"]);
    });
  });
});

describe("ICU messages in marked text", () => {
  const PLURAL = "{count(), plural, one {# item} other {# items}}";

  test("a source plural is compiled to a @match, even with no translation", () => {
    const result = processMarkers(`<p i18n>${PLURAL}</p>`, undefined, "en");
    expect(result.template)
      .toBe(`<p>@match $plural(count(), "en") { @case "one" { {{ count() }} item } @default { {{ count() }} items } }</p>`);
    expect(result.messages[0]!.parts)
      .toEqual([text(PLURAL)]);
  });

  test("a translated plural replaces the source, compiled in the build's locale", () => {
    const translations = new Map<string, readonly Part[]>([
      [messageId("", [text(PLURAL)]), [text("{count(), plural, one {# élément} other {# éléments}}")]],
    ]);
    const result = processMarkers(`<p i18n>${PLURAL}</p>`, translations, "fr");
    expect(result.template)
      .toBe(`<p>@match $plural(count(), "fr") { @case "one" { {{ count() }} élément } @default { {{ count() }} éléments } }</p>`);
  });

  test("a select is compiled to a @match on its argument", () => {
    const result = processMarkers(`<p i18n>{gender(), select, female {She} other {They}} replied</p>`);
    expect(result.template)
      .toBe(`<p>@match gender() { @case "female" { She } @default { They } } replied</p>`);
  });

  test("a translation may not change the arguments of its source", () => {
    const translations = new Map<string, readonly Part[]>([
      [messageId("", [text(PLURAL)]), [text("{total(), plural, one {# élément} other {# éléments}}")]],
    ]);
    expect(() => processMarkers(`<p i18n>${PLURAL}</p>`, translations, "fr"))
      .toThrow("The translation of");
  });

  test("a message with a broken block fails, naming what is wrong", () => {
    expect(() => processMarkers(`<p i18n>{count(), plural, one {# item}</p>`))
      .toThrow("an i18n plural has no \"}\" to close it");
  });

  test("an attribute cannot hold a plural or select", () => {
    expect(() => processMarkers(`<img i18n-alt="@@x" alt="${PLURAL}">`))
      .toThrow("alt holds a plural or select, which only text can hold");
  });

  test("an attribute with a stray brace fails", () => {
    expect(() => processMarkers(`<img i18n-alt="@@x" alt="a } b">`))
      .toThrow("write it as '}'");
  });
});

describe("inline elements in a message", () => {
  const SOURCE = `<p i18n="@@link">Read <a href="/guide">the guide</a> now</p>`;

  test("the message holds the element's tags, and the output keeps the element's markup", () => {
    const result = processMarkers(SOURCE);
    expect(result.template)
      .toBe(`<p>Read <a href="/guide">the guide</a> now</p>`);
    expect(result.messages[0]!.parts)
      .toEqual([
        { kind: "text", value: "Read " },
        { kind: "tag", index: 0, role: "open", markup: "<a href=\"/guide\">" },
        { kind: "text", value: "the guide" },
        { kind: "tag", index: 0, role: "close", markup: "</a>" },
        { kind: "text", value: " now" },
      ]);
  });

  test("a translation moves the tags, and the output takes each tag's markup from the source", () => {
    const translations = new Map<string, readonly Part[]>([
      ["link", [
        { kind: "text", value: "Lire " },
        { kind: "tag", index: 0, role: "open", markup: "" },
        { kind: "text", value: "le guide" },
        { kind: "tag", index: 0, role: "close", markup: "" },
        { kind: "text", value: " maintenant" },
      ]],
    ]);
    expect(processMarkers(SOURCE, translations, "fr").template)
      .toBe(`<p>Lire <a href="/guide">le guide</a> maintenant</p>`);
  });

  test("a translation with a tag missing is refused", () => {
    const translations = new Map<string, readonly Part[]>([
      ["link", [{ kind: "text", value: "Lire le guide" }]],
    ]);
    expect(() => processMarkers(SOURCE, translations))
      .toThrow("has the placeholders");
  });

  test("a translation that closes a tag before it opens it is refused", () => {
    const translations = new Map<string, readonly Part[]>([
      ["link", [
        { kind: "tag", index: 0, role: "close", markup: "" },
        { kind: "text", value: "le guide" },
        { kind: "tag", index: 0, role: "open", markup: "" },
      ]],
    ]);
    expect(() => processMarkers(SOURCE, translations))
      .toThrow("closes <0> before it opens it");
  });

  test("a select or plural can hold an inline element in one of its cases", () => {
    const result = processMarkers(`<p i18n>{n(), plural, one {<b>item</b>} other {<b>items</b>}}</p>`, undefined, "en");
    expect(result.template)
      .toBe(`<p>@match $plural(n(), "en") { @case "one" { <b>item</b> } @default { <b>items</b> } }</p>`);
  });
});
