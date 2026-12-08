// The routes under /guides: the overview, then one page per chapter. They load when the guides are
// first reached, so the chapters' text is not in the first download of the practical examples.
// The chapters are listed in guides-layout.ts and guides-index.ts, each with its title.

import type { Route } from "@tinker/router";
import { CreatingAProject } from "./chapters/creating-a-project.ts";
import { RoutesAndNavigation } from "./chapters/routes.ts";
import { Directives } from "./chapters/directives.ts";
import { HttpRequests } from "./chapters/http.ts";
import { MaybeAndEither } from "./chapters/maybe-and-either.ts";
import { SignalsAndResources } from "./chapters/signals-and-resources.ts";
import { TasksAndStreams } from "./chapters/tasks-and-streams.ts";
import { Testing } from "./chapters/testing.ts";
import { Templates } from "./chapters/templates.ts";
import { ServicesAndInjection } from "./chapters/services.ts";
import { WritingAComponent } from "./chapters/writing-a-component.ts";
import { GuidesIndex } from "./guides-index.ts";

/** The guide pages under the lazy `guides` route. */
export const GUIDE_CHILDREN: readonly Route[] = [
  { path: "", component: GuidesIndex },
  { path: "creating-a-project", component: CreatingAProject },
  { path: "writing-a-component", component: WritingAComponent },
  { path: "services", component: ServicesAndInjection },
  { path: "routes", component: RoutesAndNavigation },
  { path: "templates", component: Templates },
  { path: "signals-and-resources", component: SignalsAndResources },
  { path: "http", component: HttpRequests },
  { path: "directives", component: Directives },
  { path: "testing", component: Testing },
  { path: "maybe-and-either", component: MaybeAndEither },
  { path: "tasks-and-streams", component: TasksAndStreams },
];
