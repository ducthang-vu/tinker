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
