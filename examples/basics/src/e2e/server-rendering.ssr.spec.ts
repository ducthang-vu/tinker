// The example app served with server rendering: the server sends each page already rendered, in
// its locale and with its status, and the browser then takes the page over without showing it
// twice.

import { expect, test } from "@playwright/test";

test("the server sends the page already rendered", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status())
    .toBe(200);
  const html = await response.text();
  expect(html)
    .toContain("tk-server-rendered");
  expect(html)
    .toContain("<h2>Counter</h2>");
});

test("each locale's pages are rendered in that locale", async ({ request }) => {
  const english = await (await request.get("/guides")).text();
  const italian = await (await request.get("/it/guides")).text();
  expect(english)
    .toContain("<html lang=\"en\"");
  expect(italian)
    .toContain("<html lang=\"it\"");
});

test("a URL no route matches is a 404, in its locale", async ({ request }) => {
  const english = await request.get("/no-such-page");
  const italian = await request.get("/it/no-such-page");
  expect(english.status())
    .toBe(404);
  expect(italian.status())
    .toBe(404);
  expect(await italian.text())
    .toContain("<html lang=\"it\"");
});

test("a file of the client build is sent as it is", async ({ request, page }) => {
  await page.goto("/");
  const stylesheet = await page.locator("link[rel=stylesheet]")
    .first()
    .getAttribute("href");
  const response = await request.get(stylesheet!);
  expect(response.status())
    .toBe(200);
  expect(response.headers()["content-type"])
    .toContain("text/css");
});

test("the browser takes the page over: one app, running, without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.locator("tk-app"))
    .toHaveCount(1);
  await expect(page.locator("tk-app"))
    .toBeVisible();
  await expect(page.locator("tk-counter"))
    .toHaveCount(1);
  const count = page.locator("tk-counter p", { hasText: "Count:" });
  await page.locator("tk-counter button[step=\"1\"]")
    .click();
  await expect(count)
    .toHaveText("Count: 1 (odd)");
  expect(errors)
    .toEqual([]);
});

for (const path of ["/", "/guides", "/it/guides"]) {
  test(`the browser hydrates ${path}: it keeps every node the server sent`, async ({ page }) => {
    // The server's elements, recorded once the HTML is parsed, before the app starts. The
    // placeholder of a @browser block is replaced by design: the card holding it is left out.
    await page.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.readyState === "interactive") {
          const server = [...document.querySelectorAll("tk-app *")]
            .filter((node) => node.closest("tk-in-browser") === null);
          Object.assign(window, { __server: server });
        }
      });
    });
    await page.goto(path);
    // The hydration has ended once the browser has removed the region marks.
    await page.waitForFunction(() => !document.querySelector("tk-app")!.innerHTML.includes("<!--[-->"));
    const { recorded, kept } = await page.evaluate(() => {
      const server = (window as unknown as { __server: Element[] }).__server;
      return { recorded: server.length, kept: server.filter((node) => node.isConnected).length };
    });
    expect(recorded)
      .toBeGreaterThan(0);
    expect(kept)
      .toBe(recorded);
  });
}

test("the hydrated page responds, each row of a list on its own nodes", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !document.querySelector("tk-app")!.innerHTML.includes("<!--[-->"));
  const rows = page.locator("tk-todos ul")
    .first()
    .locator("li");
  await expect(rows.nth(1))
    .not.toHaveClass(/done/);
  await rows.nth(1)
    .locator("button")
    .click();
  await expect(rows.nth(1))
    .toHaveClass(/done/);
  await expect(rows.nth(2))
    .not.toHaveClass(/done/);
});

test("the server reads the books and hands them over: the browser sends no request", async ({
  page,
  request,
}) => {
  const html = await (await request.get("/it/")).text();
  expect(html)
    .toContain("<cite>Frankenstein</cite>, Mary Shelley (1818)");
  const asked: string[] = [];
  page.on("request", (sent) => {
    if (sent.url()
      .endsWith("/books.json")) asked.push(sent.url());
  });
  await page.goto("/it/");
  await page.waitForFunction(() => !document.querySelector("tk-app")!.innerHTML.includes("<!--[-->"));
  await expect(page.locator("tk-books li"))
    .toHaveCount(4);
  expect(asked)
    .toEqual([]);
});

test("the server leaves out what renders only in a browser, and the browser fills it in", async ({
  page,
  request,
}) => {
  const html = await (await request.get("/")).text();
  expect(html)
    .toMatch(/<tk-window-size tk-browser-only=""><\/tk-window-size>/);
  expect(html)
    .toContain("Your time zone appears once the page runs in your browser.");
  expect(html)
    .not.toContain("<tk-time-zone");
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error") warnings.push(message.text());
  });
  await page.goto("/");
  await expect(page.locator("tk-window-size strong"))
    .toHaveText(/^\d+ × \d+$/);
  await expect(page.locator("tk-time-zone strong"))
    .not.toBeEmpty();
  await expect(page.locator("tk-in-browser"))
    .not.toContainText("appears once the page runs");
  expect(warnings)
    .toEqual([]);
});
