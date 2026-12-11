// The server of the app: it answers every request with requestHandler from @tinker/ssr, which
// sends the client's files and renders the pages. `tinker build --ssr` builds it into
// dist-server/server.js.
//
// Run as a program (`node dist-server/server.js`, or `tinker preview --ssr`), it listens on PORT,
// 3000 by default. Imported by a host that calls the handler itself, such as a Vercel function
// (scripts/vercel-output.ts), it only exports the handler.

import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { requestHandler } from "@tinker/ssr";

/** The handler of every request, from the server build this file is part of. */
const handler = requestHandler({ root: import.meta.dirname });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer(handler)
    .listen(Number(process.env.PORT ?? 3000));
}

export default handler;
