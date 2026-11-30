// The chapters of the guides, in reading order. Each chapter's page is a route under /guides, at
// its slug (guides-routes.ts maps the slug to the page). To add a chapter: write its page, add its
// route there, and add its entry here.

/** One chapter of the guides: its URL slug, its title, and what it covers in a line. */
export interface GuideChapter {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
}

/** A chapter with the URL of its page. */
export interface GuideChapterLink extends GuideChapter {
  readonly href: string;
}

export const GUIDE_CHAPTERS: readonly GuideChapter[] = [
  {
    slug: "creating-a-project",
    title: "Creating a project",
    summary: "Write a new app with tinker new, and each option the command takes.",
  },
  {
    slug: "writing-a-component",
    title: "Writing a component",
    summary: "Generate a component, then its template, inputs, outputs, state and test.",
  },
  {
    slug: "services",
    title: "Services and injection",
    summary: "Share state between components, and configure the app with tokens and providers.",
  },
  {
    slug: "routes",
    title: "Routes and navigation",
    summary: "Show a page for each URL, with parameters, links, lazy routes and navigation from code.",
  },
  {
    slug: "templates",
    title: "Expressive templates",
    summary: "Branches, matching, lists, let, template functions, flow, pipes and template variables.",
  },
  {
    slug: "signals-and-resources",
    title: "Signals and resources",
    summary: "Hold values that update the page, and load data with states, inputs, lazy loads and mutations.",
  },
  {
    slug: "http",
    title: "Sending HTTP requests",
    summary: "Load data with a resource, send changes with a mutation, and add interceptors.",
  },
  {
    slug: "directives",
    title: "Directives",
    summary: "Add behaviour to an element with host bindings, listeners, inputs and exportAs.",
  },
  {
    slug: "testing",
    title: "Testing",
    summary: "Render components in tests, and replace children, services and resources with mocks and fakes.",
  },
  {
    slug: "maybe-and-either",
    title: "Values that may be missing or fail",
    summary: "Read Maybe and Either with match, chain steps on the success path, and compose functions.",
  },
  {
    slug: "tasks-and-streams",
    title: "Tasks, streams and emitters",
    summary: "Run tasks that can be cancelled, share values with an emitter, and switch to the newest request.",
  },
];

/** The chapters with the URL of each page, for the sidebar and the index. */
export const chapterLinks: readonly GuideChapterLink[] = GUIDE_CHAPTERS.map((chapter) => ({
  ...chapter,
  href: `/guides/${chapter.slug}`,
}));
