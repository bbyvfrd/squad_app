// e2e/helpers/booking.ts
import {
  expect,
  request,
  test,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { authenticate } from "./auth";
import { withoutGoogle } from "./google";

// The users not cleaned up after yet: the Cookie header of each. A worker runs one test at
// a time, so these are the current test's.
const sessions = new Set<string>();

// Call it for a user who signed up outside withUsers.
export async function cleanUpLater(context: BrowserContext) {
  sessions.add((await context.cookies()).map((c) => `${c.name}=${c.value}`).join("; "));
}

// Cancels the games and removes the venues these users still have. For test.afterEach: a
// test that times out abandons withUsers before its cleanup is done, and a hook is still
// awaited then.
export async function cleanUp() {
  const baseURL = test.info().project.use.baseURL;
  await Promise.all(
    [...sessions].map(async (cookie) => {
      await cleanUpUser(cookie, baseURL);
      sessions.delete(cookie);
    }),
  );
}

// Runs `body` with `count` new users, each on a page in its own context. Whatever
// happens, their games and venues are taken down (a deployed list is shared between runs)
// and the contexts are closed.
export async function withUsers(
  browser: Browser,
  baseURL: string | undefined,
  count: number,
  body: (...pages: Page[]) => Promise<void>,
  names: string[] = [],
) {
  const contexts: BrowserContext[] = [];
  const pages: Page[] = [];
  try {
    while (pages.length < count) {
      const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
      contexts.push(context);
      // a step that hangs fails here, before the test's own timeout, so cleanup still runs
      context.setDefaultTimeout(20_000);
      await withoutGoogle(context);
      const page = await context.newPage();
      await authenticate(page, baseURL, names[pages.length]);
      await cleanUpLater(context);
      pages.push(page);
    }
    await body(...pages);
  } finally {
    await cleanUp();
    // closing what a timeout already closed must not replace the test's error, and neither must
    // a stand-in that is still answering
    await Promise.all(
      contexts.map(async (c) => {
        await c.unrouteAll({ behavior: "ignoreErrors" }).catch(() => {});
        await c.close().catch(() => {});
      }),
    );
  }
}

// Best effort: it must neither fail a test that passed nor replace the error of one that
// failed.
async function cleanUpUser(cookie: string, baseURL: string | undefined) {
  const origin = new URL(baseURL ?? "http://127.0.0.1:3000").origin;
  try {
    const api = await request.newContext({
      baseURL: origin,
      timeout: 10_000,
      // sent by hand: the session cookie is Secure, and a jar would not send it over http
      extraHTTPHeaders: { cookie, origin, "x-squad-csrf": "1" },
    });
    try {
      const res = await api.get("/api/v1/me/games?role=hosting&when=upcoming");
      const { items } = (await res.json()) as { items: { id: string; status: string }[] };
      for (const game of items.filter((g) => g.status !== "cancelled")) {
        const done = await api.patch(`/api/v1/games/${game.id}`, { data: { action: "cancel" } });
        if (!done.ok()) console.warn(`e2e cleanup: ${game.id} not cancelled, ${done.status()}`);
      }
      const listed = await api.get("/api/v1/me/venues");
      if (!listed.ok()) return; // not a venue account
      const { items: venues } = (await listed.json()) as { items: { id: string }[] };
      for (const venue of venues) {
        const done = await api.delete(`/api/v1/venues/${venue.id}`);
        if (!done.ok()) console.warn(`e2e cleanup: ${venue.id} not removed, ${done.status()}`);
      }
    } finally {
      await api.dispose();
    }
  } catch (error) {
    console.warn(`e2e cleanup failed (${String(error).split("\n")[0]})`);
  }
}

// The Baku date that many days from today, as YYYY-MM-DD.
export function dayInBaku(days: number): string {
  const d = new Date(Date.now() + (days * 24 + 4) * 3_600_000); // Baku is UTC+4
  return d.toISOString().slice(0, 10);
}
// So the game is always in the future.
export const tomorrowInBaku = () => dayInBaku(1);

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
    sport?: string;
    capacity?: number;
    startsAt?: string;
    title?: string;
    locationText?: string;
    point?: { lat: number; lng: number };
    city?: string;
    venueId?: string;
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

// Goes as far as checking a place that is on no map, on Create game.
export async function namePlace(page: Page, place: string) {
  await page.getByRole("button", { name: /add a location/i }).click();
  const location = page.getByRole("dialog");
  await location.getByRole("textbox").fill(place);
  await location.getByRole("button", { name: `Use "${place}"` }).click();
  await expect(location.getByRole("heading", { name: "Check the place" })).toBeVisible();
}
export async function acceptPlace(page: Page) {
  await page.getByRole("button", { name: "Use this place" }).click();
  await expect(page.getByRole("button", { name: "Change location" })).toBeFocused();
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

// A slow connection: the answers to taps on links wait until the returned function is
// called. What was prefetched before the tap is already here: to see a placeholder, wait for
// networkidle first.
export async function holdPages(page: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/*", async (route) => {
    const headers = route.request().headers();
    if (headers.rsc && !headers["next-router-prefetch"]) await held;
    await route.fallback(); // not continue(): that skips the stand-ins for Google
  });
  return () => release();
}

// The grey shapes of a placeholder.
export const shapes = (page: Page) => page.locator("main .sq-skeleton");

// Opens a page's placeholder and stays there: the answer is cut where the page itself begins,
// and the scripts that would ask for the rest don't load.
export async function openPlaceholder(page: Page, path: string) {
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.isNavigationRequest()) {
      const response = await route.fetch();
      const html = await response.text();
      const start = html.indexOf('<div hidden id="S:');
      expect(start, `${path} sends its placeholder first`).toBeGreaterThan(0);
      await route.fulfill({ response, body: html.slice(0, start) });
    } else if (request.resourceType() === "script") await route.abort();
    else await route.fallback();
  });
  await page.goto(path);
  await page.unrouteAll();
  await expect(shapes(page).first()).toBeVisible();
}

// The page itself is here, not its placeholder. For a moment on a full load a page can be in
// the document twice, once hidden (React's streaming): getByText would find both.
export async function arrived(page: Page) {
  await expect(shapes(page)).toHaveCount(0);
  await expect(page.locator('body > div[hidden][id^="S:"] > :not(template)')).toHaveCount(0);
}
