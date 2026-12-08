// URL safety for attributes that take a URL (href, src, action, …). Following Angular's
// rule, a URL is refused when the browser would run it as script (`javascript:`), and
// a `data:` URL is refused except on a media attribute (src, srcset, poster), where it
// may be an image, video or audio file in base64. Every other scheme, and every
// relative URL, is allowed. A refused binding leaves the attribute unset. Event
// attributes (`on…`) are refused when the template or host metadata is read, so user
// text cannot become an event handler.

const URL_ATTRIBUTES = new Set([
  "href",
  "src",
  "action",
  "formaction",
  "xlink:href",
  "cite",
  "poster",
  "background",
  "codebase",
  "data",
  "icon",
  "manifest",
  "lowsrc",
  "dynsrc",
  "usemap",
  "longdesc",
  "classid",
  "profile",
]);
/** Attributes that hold a list of URLs, each of which is checked: see `isSafeUrlValue`. */
const URL_LIST_ATTRIBUTES = new Set(["srcset", "ping"]);
/** Attributes that may hold a media `data:` URL (an image, video or audio file). */
const MEDIA_ATTRIBUTES = new Set(["src", "srcset", "poster"]);
/** The `data:` URLs a media attribute may hold: base64 image, video or audio, as Angular allows. */
const MEDIA_DATA_URL = /^data:(?:image\/(?:bmp|gif|jpeg|jpg|png|tiff|webp)|video\/(?:mpeg|mp4|ogg|webm)|audio\/(?:mp3|oga|ogg|opus));base64,[a-z0-9+/]+=*$/i;
/** Resolves relative URLs: a relative one takes this base's protocol, which is not refused. */
const BASE = "https://base.invalid/";

/** Whether `name` is an attribute whose value is a URL, or a list of them. */
export function isUrlAttribute(name: string): boolean {
  const lower = name.toLowerCase();
  return URL_ATTRIBUTES.has(lower) || URL_LIST_ATTRIBUTES.has(lower);
}

/**
 * Whether `name` is an event attribute (`onclick`, …), which cannot be bound. Every
 * name starting with `on` is refused, since any of them may be an event handler.
 */
export function isEventAttribute(name: string): boolean {
  return /^on/i.test(name);
}

/**
 * Whether one URL may be set on an attribute: not `javascript:`, and a `data:` URL only
 * when `media` is true and the URL is a base64 image, video or audio. The URL is parsed the
 * way the browser parses it, so tabs, newlines and leading spaces cannot hide the scheme.
 * A URL that does not parse is refused.
 */
function isSafeOneUrl(value: string, media: boolean): boolean {
  let protocol: string;
  try {
    protocol = new URL(value, BASE).protocol;
  } catch {
    return false;
  }
  if (protocol === "javascript:") {
    return false;
  }
  if (protocol === "data:") {
    return media && MEDIA_DATA_URL.test(value);
  }
  return true;
}

/**
 * Whether every URL in `value` is safe for the attribute `name`. `srcset` and `ping` list
 * URLs separated by whitespace; a `srcset` candidate's comma after its URL is not part of it
 * (a `data:` URL has a comma of its own, so the commas are not split on). Each token is
 * checked, descriptors included, which are relative and so pass. Any other attribute holds
 * one URL. A `data:` URL is allowed only on a media attribute (see `MEDIA_ATTRIBUTES`).
 */
export function isSafeUrlValue(name: string, value: string): boolean {
  const lower = name.toLowerCase();
  const media = MEDIA_ATTRIBUTES.has(lower);
  if (URL_LIST_ATTRIBUTES.has(lower)) {
    return value.split(/\s+/)
      .every((token) => isSafeOneUrl(token.replace(/,+$/, ""), media));
  }
  return isSafeOneUrl(value, media);
}
