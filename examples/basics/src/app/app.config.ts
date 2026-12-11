// The providers of the app, shared by its two entries: main.ts in the browser, and
// main.server.ts on the server.

import type { Provider } from "@tinker/core";
import { HTTP_PROVIDERS } from "@tinker/http";
import { provideRouter } from "@tinker/router";
import { ROUTES } from "./routes.ts";

/** The providers the app runs with, in the browser and on the server. */
export const appProviders: readonly Provider[] = [...provideRouter(ROUTES), ...HTTP_PROVIDERS];
