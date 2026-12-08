// The language switcher: a link to the same page in each language. Each language is its own build,
// served from its own folder, so a link is a plain link (a full page load), not a router link.

import { Component, computed, inject } from "@tinker/core";
import { Router } from "@tinker/router";
import { I18n } from "./i18n.ts";

@Component({
  selector: "tk-locale-switcher",
  template: `
    <nav class="locales" aria-label="Language" i18n-aria-label="@@locale.label">
      @map links(); let link {
        <a [href]="link.href" [class.current]="link.current" [lang]="link.id">{{ link.label }}</a>
      }
    </nav>
  `,
})
export class LocaleSwitcher {
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  readonly links = computed(() => {
    const appPath = this.router.url()
      .format();
    return this.i18n.langs.map((target) => ({
      id: target.id,
      label: target.label,
      href: this.i18n.hrefIn(target, appPath),
      current: target.id === this.i18n.currentLang.id,
    }));
  });
}
