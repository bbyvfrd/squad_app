// e2e/helpers/auth.ts
// Shared e2e auth fixture. The /app proxy guard bounces anonymous visitors to /signin,
// so any spec that renders an in-app surface needs a real session first. We mint one
// the cheap way: POST /api/v1/auth/signup, which writes the httpOnly session cookie into
// the page's BrowserContext (shared cookie jar between page.request and page navigations).
// Email confirmations are OFF for the demo (§9), so signup returns a usable session
// immediately. The CSRF gate (§7) needs both the x-squad-csrf custom header and a
// same-origin Origin — so we resolve the origin from the configured baseURL and send both.
import { expect, test, type Page } from "@playwright/test";

// A hosted Supabase project takes 30 sign-ups in five minutes from one address, then one more
// every ten seconds, and the app's server is one address for everybody. The suite needs more
// than that, so on a deployment a refused sign-up waits for its turn. Its test gets the time back.
async function inTurn(page: Page, signUp: () => Promise<number>) {
  const info = test.info();
  while ((await signUp()) === 429) {
    const wait = 10_000 + Math.random() * 5_000; // the workers don't ask at the same moment
    info.setTimeout(info.timeout + wait);
    await page.waitForTimeout(wait);
  }
}

export async function authenticate(
  page: Page,
  baseURL: string | undefined,
  fullName = "E2E Tester",
) {
  const origin = new URL(baseURL ?? "http://127.0.0.1:3000").origin;
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await inTurn(page, async () => {
    const res = await page.request.post("/api/v1/auth/signup", {
      headers: { "content-type": "application/json", "x-squad-csrf": "1", origin },
      data: { email, password: "password1", fullName, displayName: null },
    });
    if (res.status() !== 429) expect(res.status(), await res.text()).toBe(201);
    return res.status();
  });
}

// Sends the filled in form of /signup.
export async function createAccount(
  page: Page,
  send = () => page.getByRole("button", { name: /create account/i }).click(),
) {
  await inTurn(page, async () => {
    const answer = page.waitForResponse("**/api/v1/auth/signup");
    await send();
    return (await answer).status();
  });
}
