// @tinker/ssr: serving a server-rendered Tinker app from Node. It runs on the server only.
//
// `tinker build --ssr` builds the app's client, and a server bundle per locale with a manifest.
// The app's server (`src/server.ts`) hands each request to `requestHandler`, which serves the
// client's files and renders every other request with the app's server entry
// (`src/main.server.ts`, a `ServerEntry`).

export { requestHandler, type RequestHandler, type RequestHandlerOptions } from "./lib/request-handler.ts";
export type { RenderRequest, ServerEntry } from "./lib/server-entry.ts";
export { MANIFEST_FILE, type ServerLocale, type ServerManifest } from "./lib/manifest.ts";
