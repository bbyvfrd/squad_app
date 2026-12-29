import { test, expect } from "@playwright/test";
import { authenticate } from "./helpers/auth";
import { expectAccessible } from "./helpers/axe";

test("health endpoint reports ok when the database is reachable", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  await expect(res.json()).resolves.toEqual({ status: "ok", db: "up" });
});

test("no answer can be framed by another site, and the API's are not kept", async ({ request }) => {
  for (const path of ["/signin", "/api/v1/auth/session"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
  const session = await request.get("/api/v1/auth/session");
  expect(session.headers()["cache-control"]).toContain("no-store");
});

// The client surface lives at /app (route group app/(client)/app), not /. There is no
// root page in v1, so we assert against the path the page actually renders at. /app is
// proxy-guarded, so mint a session first via the shared helper.
test("client surface renders Home", async ({ page, baseURL }) => {
  await authenticate(page, baseURL);
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /create game/i }).first()).toBeVisible();
});

test("a signed-out visitor to /venue is asked to sign in", async ({ page }) => {
  await page.goto("/venue");
  await expect(page).toHaveURL(/\/signin\?next=%2Fvenue$/);
});

test("a mistyped address says so, signed in or not", async ({ page, baseURL }) => {
  const title = page.getByRole("heading", { name: "This page is out of bounds" });
  expect((await page.goto("/gmaes"))?.status()).toBe(404);
  await expect(title).toBeVisible();
  await expect(page).toHaveTitle("Page not found · SQUAD");
  await expectAccessible(page, "not found");

  await authenticate(page, baseURL);
  await page.goto("/app"); // a new account is a player from here on
  expect((await page.goto("/app/gmaes"))?.status()).toBe(404);
  await expect(title).toBeVisible();
  await page.getByRole("link", { name: "Go to home" }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("a signed-out phone can read what it needs for the home screen", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  const { icons } = (await res.json()) as { icons: { src: string }[] };
  for (const src of [...icons.map((i) => i.src), "/apple-icon.png", "/favicon.ico"]) {
    const icon = await request.get(src, { maxRedirects: 0 });
    expect(icon.status(), src).toBe(200);
    expect(icon.headers()["content-type"], src).toMatch(/^image\//);
  }
});

test("Create game keeps its two time boxes inside the page gutter", async ({ page, baseURL }) => {
  await authenticate(page, baseURL);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/app/games/new");
    const end = page.locator(".v1-input", { has: page.getByLabel(/^End time/) });
    await expect(end).toBeVisible(); // the form can still be streaming in
    const box = (await end.boundingBox())!;
    expect(box.x + box.width, `${width}px`).toBeLessThanOrEqual(width - 22);
  }
});
