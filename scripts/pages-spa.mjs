// Makes a GitHub Pages site serve the deep links of a single-page app, such as /it/guides/routes,
// which are not files. Pages answers a path with no file by its one 404.html, so that page
// redirects to the index of the locale the path is in, with the path after "?/". The index
// restores the path before the app starts, so the router reads the URL the visitor asked for. This
// is the usual method for Pages (spa-github-pages), with one folder per locale.
//
// `node scripts/pages-spa.mjs <site> <base> <tinker.json>` rewrites the site in place: it writes
// 404.html, and adds the restore script to the index of each locale. The locales are the paths of
// the i18n settings in tinker.json; the root locale's folder is the site's base.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/** Marks the restore script, so that running the rewrite twice changes nothing more. */
export const MARKER = "<!-- tinker-pages-spa -->";

/**
 * The page Pages serves for any path with no file. It redirects to the index of the path's locale.
 *
 * @param base The folder the site is served under, such as "/tinker/", ending in "/".
 * @param folders The folders of the locales other than the root, such as ["it"].
 * @returns The HTML of 404.html.
 */
export function notFoundPage(base, folders) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Redirecting</title>
${MARKER}
<script>
  (function () {
    var base = ${JSON.stringify(base)};
    var folders = ${JSON.stringify(folders)};
    var path = location.pathname.slice(base.length);
    var head = path.split("/")[0];
    var folder = folders.indexOf(head) >= 0 ? head + "/" : "";
    var rest = path.slice(folder.length);
    location.replace(base + folder + "?/" + encodeURIComponent(rest + location.search + location.hash));
  })();
</script>
</head>
<body></body>
</html>
`;
}

/**
 * The script that restores the path a redirect from 404.html carried, before the app starts.
 *
 * @returns The HTML to put in the head of an index page.
 */
export function restoreScript() {
  return `${MARKER}
<script>
  (function () {
    if (location.search.indexOf("?/") === 0) {
      history.replaceState(null, "", location.pathname + decodeURIComponent(location.search.slice(2)));
    }
  })();
</script>`;
}

/**
 * Adds the restore script to an index page, once.
 *
 * @param html The index page.
 * @returns The page, with the script in its head.
 */
export function withRestore(html) {
  if (html.includes(MARKER)) {
    return html;
  }
  return html.replace("</head>", `${restoreScript()}\n</head>`);
}

/**
 * The locale folders of a tinker.json: each locale's path, except the root's.
 *
 * @param settings The parsed tinker.json, whose i18n.locales maps each locale to its settings.
 * @returns The folders, such as ["it"].
 */
export function localeFolders(settings) {
  return Object.values(settings.i18n.locales)
    .map((entry) => entry.path)
    .filter((folder) => folder !== "");
}

/**
 * Rewrites a built site so Pages serves its deep links.
 *
 * @param site The folder of the built site.
 * @param base The folder the site is served under.
 * @param folders The locale folders, other than the root.
 */
export function rewriteSite(site, base, folders) {
  writeFileSync(path.join(site, "404.html"), notFoundPage(base, folders));
  for (const index of [".", ...folders]) {
    const file = path.join(site, index, "index.html");
    writeFileSync(file, withRestore(readFileSync(file, "utf8")));
  }
}

const scriptPath = process.argv[1] === undefined ? undefined : path.resolve(process.argv[1]);
if (scriptPath === fileURLToPath(import.meta.url)) {
  const [site, base, settingsFile] = process.argv.slice(2);
  if (site === undefined || base === undefined || settingsFile === undefined) {
    process.stderr.write("Usage: node scripts/pages-spa.mjs <site> <base> <tinker.json>\n");
    process.exitCode = 2;
  } else if (!existsSync(settingsFile)) {
    process.stderr.write(`${settingsFile} does not exist\n`);
    process.exitCode = 1;
  } else {
    rewriteSite(site, base, localeFolders(JSON.parse(readFileSync(settingsFile, "utf8"))));
    process.stdout.write(`Rewrote ${site} for Pages under ${base}\n`);
  }
}
