// e2e/helpers/booking.ts
import {
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { authenticate } from "./auth";

// Runs `body` with `count` new users, each on a page in its own context, and closes
// the contexts whatever happens.
export async function withUsers(
  browser: Browser,
  baseURL: string | undefined,
  count: number,
  body: (...pages: Page[]) => Promise<void>,
  names: string[] = [],
) {
  const contexts: BrowserContext[] = [];
  try {
    const pages: Page[] = [];
    while (pages.length < count) {
      const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
      contexts.push(context);
      const page = await context.newPage();
      await authenticate(page, baseURL, names[pages.length]);
      pages.push(page);
    }
    await body(...pages);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
}

// Tomorrow in Baku as YYYY-MM-DD, so the game is always in the future.
export function tomorrowInBaku(): string {
  const d = new Date(Date.now() + 28 * 3_600_000); // +24h, +4h Baku offset
  return d.toISOString().slice(0, 10);
}

export async function expectStatus(page: Page, label: RegExp) {
  await expect(page.getByText(label).first()).toBeVisible();
}

// Set up state through the API so the UI is only used for the step under test. The
// fetch runs in the page: page.request does not send the Secure session cookie over http.
export async function api<T>(
  page: Page,
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: unknown,
): Promise<T> {
  if (page.url() === "about:blank") await page.goto("/api/health");
  const res = await page.evaluate(
    async ({ method, path, body }) => {
      const r = await fetch(path, {
        method,
        headers: { "content-type": "application/json", "x-squad-csrf": "1" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { ok: r.ok, status: r.status, text: await r.text() };
    },
    { method, path, body },
  );
  expect(res.ok, `${method} ${path} -> ${res.status} ${res.text}`).toBe(true);
  return JSON.parse(res.text) as T;
}

// A game for tomorrow, 19:30 Baku, unless told otherwise.
export async function createGame(
  page: Page,
  over: {
    capacity?: number;
    startsAt?: string;
    title?: string;
    locationText?: string;
    notes?: string;
  } = {},
) {
  const title = over.title ?? `E2E ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const { game } = await api<{ game: { id: string } }>(page, "POST", "/api/v1/games", {
    sport: "football",
    title,
    startsAt: `${tomorrowInBaku()}T19:30:00+04:00`,
    capacity: 10,
    ...over,
  });
  return { id: game.id, title, url: `/app/games/${game.id}` };
}

export async function requestSpot(page: Page, gameId: string): Promise<string> {
  const path = `/api/v1/games/${gameId}/participations`;
  return (await api<{ participation: { id: string } }>(page, "POST", path, {})).participation.id;
}

export const actOn = (page: Page, participationId: string, action: "approve" | "decline") =>
  api(page, "PATCH", `/api/v1/participations/${participationId}`, { action });

// What a role token resolves to in the theme now on screen.
export const tokenColor = (page: Page, token: string) =>
  page.evaluate((t) => {
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.color = `var(${t})`;
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);

export async function expectColors(target: Locator, background: string, color: string) {
  await expect(target).toHaveCSS("background-color", await tokenColor(target.page(), background));
  await expect(target).toHaveCSS("color", await tokenColor(target.page(), color));
}

export async function setTheme(page: Page, theme: "light" | "dark") {
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
}

// What is wider than it may be: the page itself, and anything inside an open sheet
// (a modal dialog's overflow does not widen the page).
export const overflowing = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const { scrollWidth } = document.documentElement;
    if (scrollWidth > innerWidth) found.push(`page ${scrollWidth}px`);
    for (const el of document.querySelectorAll("dialog[open] *")) {
      const { overflowX } = getComputedStyle(el);
      if (overflowX !== "visible" || el.clientWidth === 0) continue;
      if (el.scrollWidth > el.clientWidth + 1) found.push(`${el.className} ${el.scrollWidth}px`);
    }
    return found;
  });
