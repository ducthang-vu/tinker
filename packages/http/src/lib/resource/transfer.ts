// Transfer of a resource's response from a server render to the browser (`transfer: true`). On
// the server, a response the resource loads is set in the app's TransferState under the request's
// key; in the browser, the first load of the same request takes it from there and sends nothing.
//
// The key is the request itself: its verb, its URL with the params in name order, and its body
// as JSON with the keys of every object in order. The server and the browser compute it from the
// same inputs, so the same request finds its response whatever component or order made it. A
// request whose inputs differ in the browser misses, and is sent as usual. Headers are not in it.
//
// The value is the body as the backend read it, before the resource's `parse`: the JSON value or
// the text. The browser runs `parse` on it as on a response from the network.
//
// Only a response the resource accepted is set: one its `parse` took, and, with the response type
// `"auto"`, one that is JSON. A body the resource refuses (a login page answered with 200 instead
// of the data, say) is not written into the page, and the browser sends the request itself.

import { DEV_MODE, inject, TransferState, type Task } from "@tinker/core";
import { flatMap, getOrElse, map, succeed } from "@tinker/functional";
import { type HttpError, isJson } from "../backend/backend.ts";
import { type BodyParser, parsedBody } from "../backend/body.ts";
import { HttpRequest, type HttpResponse, type HttpResponseType } from "../backend/request.ts";

/** The response types whose body is JSON data, and so can be written into the page. */
const TRANSFERABLE: ReadonlySet<HttpResponseType> = new Set(["auto", "text"]);

/**
 * The store a resource with `transfer: true` uses, taken from the injector: none when the response
 * type is not transferable, which development mode refuses.
 *
 * @param responseType The resource's response type; `"auto"` when it is not given.
 * @returns The app's TransferState, or `undefined` when the resource transfers nothing.
 * @throws An Error in development mode, when the response type is a `Blob`, an `ArrayBuffer` or a
 *   stream, which cannot be written into the page.
 */
export function transferStore(
  responseType: HttpResponseType = "auto",
): TransferState | undefined {
  if (TRANSFERABLE.has(responseType)) {
    return inject(TransferState, { optional: true }) ?? undefined;
  }
  if (inject(DEV_MODE, { optional: true }) === true) {
    throw new Error(`httpResource: transfer takes a response type of "auto" or "text", not `
      + `"${responseType}", whose body cannot be written into the page.`);
  }
  return undefined;
}

/**
 * The value of the response to `request` through `store`, checked by `parse`: from the body a
 * server render set under the request's key, or from the response `send` gives. A recording store
 * keeps that response's body under the key once the resource has accepted it (see `accepted`).
 *
 * @param store The app's TransferState.
 * @param request The request.
 * @param send Sends the request.
 * @param parse Checks the body, as the resource's `parse`.
 * @returns The value, or the failure of the request or of `parse`.
 */
export function viaTransfer<T>(
  store: TransferState,
  request: HttpRequest,
  send: () => Task<HttpResponse, HttpError | Error>,
  parse?: BodyParser<T>,
): Task<T, HttpError | Error> {
  const key = transferKey(request);
  const sent = (): Task<T, HttpError | Error> =>
    flatMap(send(), (response) =>
      map(parsedBody(succeed(response), request, parse), (value) => {
        if (store.recording && accepted(request, response)) {
          store.set(key, response.body);
        }
        return value;
      }));
  return getOrElse(
    map(store.get(key), (body): Task<T, HttpError | Error> =>
      parsedBody(succeed({ status: 200, headers: {}, body }), request, parse)),
    undefined,
  ) ?? sent();
}

/**
 * Whether the body of `response` is one to hand to the browser, once `parse` took it: any text
 * when the resource asked for text, and only JSON when it asked for `"auto"`, which reads any
 * other content type as text the resource did not ask for.
 *
 * @param request The request, whose response type is checked.
 * @param response The response.
 * @returns `true` when the body is set in the store.
 */
function accepted(request: HttpRequest, response: HttpResponse): boolean {
  return request.responseType === "text" || isJson(contentType(response));
}

/**
 * The content type of `response`, whatever the case of the header's name; `""` without one.
 *
 * @param response The response.
 * @returns The content type.
 */
function contentType(response: HttpResponse): string {
  return Object.entries(response.headers)
    .find(([name]) => name.toLowerCase() === "content-type")?.[1] ?? "";
}

/**
 * The key of `request` in the store: its verb, its URL with the params in name order, and its
 * body as ordered JSON.
 *
 * @param request The request.
 * @returns The key.
 */
export function transferKey(request: HttpRequest): string {
  const params = Object.fromEntries(Object.entries(request.params)
    .sort(([a], [b]) => (a < b ? -1 : 1)));
  const url = new HttpRequest(request.method, request.url, { params }).urlWithParams;
  const body = request.body === undefined ? "" : ` ${JSON.stringify(request.body, ordered)}`;
  return `${request.method} ${url}${body}`;
}

/**
 * A JSON replacer that writes each plain object with its keys in order, so two bodies with the
 * same data give the same text.
 *
 * @param _key The key of the value, unused.
 * @param value The value.
 * @returns The value, with an object's keys in order.
 */
function ordered(_key: string, value: unknown): unknown {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;
}
