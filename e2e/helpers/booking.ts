// e2e/helpers/booking.ts
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { authenticate } from "./auth";

export async function signedInPage(browser: Browser, baseURL: string | undefined) {
  const context: BrowserContext = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  const page: Page = await context.newPage();
  await authenticate(page, baseURL);
  return { context, page };
}

// Tomorrow in Baku as YYYY-MM-DD, so the game is always in the future.
export function tomorrowInBaku(): string {
  const d = new Date(Date.now() + 28 * 3_600_000); // +24h, +4h Baku offset
  return d.toISOString().slice(0, 10);
}

export async function expectStatus(page: Page, label: RegExp) {
  await expect(page.getByText(label).first()).toBeVisible();
}
