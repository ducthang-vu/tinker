// The guides' overview: a card for each chapter, with its title and what it covers.

import { Component } from "@tinker/core";
import { RouterLink } from "@tinker/router";

@Component({
  selector: "tk-guides-index",
  styles: `
    tk-guides-index { display: block; }
    .guide-cards {
      margin-top: 2rem;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      gap: 1rem;
    }
    .guide-card {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      padding: 1.1rem 1.2rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      text-decoration: none;
    }
    .guide-card:hover { border-color: var(--accent); }
    .guide-card span { color: var(--muted); font-size: 0.9rem; }
  `,
  template: `
    <header class="intro">
      <p class="eyebrow" i18n="@@guides.eyebrow">Guides</p>
      <h1 i18n="@@guides.title">Guides</h1>
      <p class="lede" i18n="@@guides.lede">
        Chapters on using Tinker. Each one starts with the simplest use, with an example, and then
        covers the details.
      </p>
    </header>
    <div class="guide-cards">
        <a class="guide-card" routerlink="/guides/creating-a-project">
          <span i18n="@@chapter.creating-a-project.number">Chapter 1</span>
          <strong i18n="@@chapter.creating-a-project.title">Creating a project</strong>
          <span i18n="@@chapter.creating-a-project.summary">Write a new app with tinker new, and each option the command takes.</span>
        </a>
        <a class="guide-card" routerlink="/guides/writing-a-component">
          <span i18n="@@chapter.writing-a-component.number">Chapter 2</span>
          <strong i18n="@@chapter.writing-a-component.title">Writing a component</strong>
          <span i18n="@@chapter.writing-a-component.summary">Generate a component, then its template, inputs, outputs, state and test.</span>
        </a>
        <a class="guide-card" routerlink="/guides/services">
          <span i18n="@@chapter.services.number">Chapter 3</span>
          <strong i18n="@@chapter.services.title">Services and injection</strong>
          <span i18n="@@chapter.services.summary">Share state between components, and configure the app with tokens and providers.</span>
        </a>
        <a class="guide-card" routerlink="/guides/routes">
          <span i18n="@@chapter.routes.number">Chapter 4</span>
          <strong i18n="@@chapter.routes.title">Routes and navigation</strong>
          <span i18n="@@chapter.routes.summary">Show a page for each URL, with parameters, links, lazy routes and navigation from code.</span>
        </a>
        <a class="guide-card" routerlink="/guides/templates">
          <span i18n="@@chapter.templates.number">Chapter 5</span>
          <strong i18n="@@chapter.templates.title">Expressive templates</strong>
          <span i18n="@@chapter.templates.summary">Branches, matching, lists, let, template functions, flow, pipes and template variables.</span>
        </a>
        <a class="guide-card" routerlink="/guides/signals-and-resources">
          <span i18n="@@chapter.signals-and-resources.number">Chapter 6</span>
          <strong i18n="@@chapter.signals-and-resources.title">Signals and resources</strong>
          <span i18n="@@chapter.signals-and-resources.summary">Hold values that update the page, and load data with states, inputs, lazy loads and mutations.</span>
        </a>
        <a class="guide-card" routerlink="/guides/http">
          <span i18n="@@chapter.http.number">Chapter 7</span>
          <strong i18n="@@chapter.http.title">Sending HTTP requests</strong>
          <span i18n="@@chapter.http.summary">Load data with a resource, send changes with a mutation, and add interceptors.</span>
        </a>
        <a class="guide-card" routerlink="/guides/directives">
          <span i18n="@@chapter.directives.number">Chapter 8</span>
          <strong i18n="@@chapter.directives.title">Directives</strong>
          <span i18n="@@chapter.directives.summary">Add behaviour to an element with host bindings, listeners, inputs and exportAs.</span>
        </a>
        <a class="guide-card" routerlink="/guides/testing">
          <span i18n="@@chapter.testing.number">Chapter 9</span>
          <strong i18n="@@chapter.testing.title">Testing</strong>
          <span i18n="@@chapter.testing.summary">Render components in tests, and replace children, services and resources with mocks and fakes.</span>
        </a>
        <a class="guide-card" routerlink="/guides/maybe-and-either">
          <span i18n="@@chapter.maybe-and-either.number">Chapter 10</span>
          <strong i18n="@@chapter.maybe-and-either.title">Values that may be missing or fail</strong>
          <span i18n="@@chapter.maybe-and-either.summary">Read Maybe and Either with match, chain steps on the success path, and compose functions.</span>
        </a>
        <a class="guide-card" routerlink="/guides/tasks-and-streams">
          <span i18n="@@chapter.tasks-and-streams.number">Chapter 11</span>
          <strong i18n="@@chapter.tasks-and-streams.title">Tasks, streams and emitters</strong>
          <span i18n="@@chapter.tasks-and-streams.summary">Run tasks that can be cancelled, share values with an emitter, and switch to the newest request.</span>
        </a>
    </div>
  `,
  imports: [RouterLink],
})
export class GuidesIndex {}
