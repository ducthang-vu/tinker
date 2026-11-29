// ScrollRestoration: saves the page's scroll position when a navigation leaves a history entry, and
// moves the page once the navigation's new page has rendered. The render is reported by
// NEXT_RENDER_HOOKS, which provideRouter fills from RenderHooks; a test provides its own.

import { inject, Injectable, InjectionToken } from "@tinker/core";
import type { Cancel } from "@tinker/functional";
import { Location } from "../location/location.ts";
import { VIEWPORT } from "./viewport.ts";

/** What the scroll needs from the engine: a hook that runs after the next render. */
export interface NextRenderHooks {
  /** Runs `hook` once, after the next render. Cancelling before that prevents it. */
  afterNextRender(hook: () => void): Cancel;
}

/** The next-render hooks the scroll uses. provideRouter fills it from RenderHooks. */
export const NEXT_RENDER_HOOKS = new InjectionToken<NextRenderHooks>("NEXT_RENDER_HOOKS");

@Injectable()
/** Saves and restores the scroll position of the page, across history entries. */
export class ScrollRestoration {
  private readonly location = inject(Location);
  private readonly viewport = inject(VIEWPORT);
  private readonly renderHooks = inject(NEXT_RENDER_HOOKS);
  /** The scroll position of each history entry, by the entry's key, as the router left it. */
  private readonly positions = new Map<string, number>();
  /** Cancels the scroll that waits for the next render, when there is one. */
  private pending: Cancel | undefined;

  /** Saves the scroll position of the current entry, before a navigation leaves it. */
  save(): void {
    this.positions.set(this.location.key(), this.viewport.scrollY());
  }

  /**
   * Scrolls to where a navigation lands, after its page has rendered. A back or forward move goes
   * to the position the entry was left at; any other navigation goes to the top of the page.
   *
   * @param arrival How the navigation arrived: `pop` for a back or forward move.
   */
  restore(arrival: "push" | "pop"): void {
    this.cancelPending();
    const target = arrival === "pop" ? this.positions.get(this.location.key()) ?? 0 : 0;
    this.pending = this.renderHooks.afterNextRender(() => {
      this.pending = undefined;
      this.viewport.scrollTo(target);
    });
  }

  /** Cancels a scroll that waits for the next render, so a newer navigation is not overtaken. */
  cancelPending(): void {
    this.pending?.();
    this.pending = undefined;
  }
}
