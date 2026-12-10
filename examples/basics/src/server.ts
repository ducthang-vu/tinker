// The server of the app: it answers every request with requestHandler from @tinker/ssr, which
// sends the client's files and renders the pages. `tinker build --ssr` builds it into
// dist-server/server.js, which a host runs with `node dist-server/server.js`; PORT gives the port.

import { createServer } from "node:http";
import { requestHandler } from "@tinker/ssr";

/** The handler of every request, from the server build this file is part of. */
const handler = requestHandler({ root: import.meta.dirname });

createServer(handler)
  .listen(Number(process.env.PORT ?? 3000));

export default handler;
