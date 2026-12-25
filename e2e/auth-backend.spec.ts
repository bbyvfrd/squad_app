// e2e/auth-backend.spec.ts
// The auth half of the golden path against the live backend (design §11.6):
// signup with email/password lands in /app, then signin and signout work. Unlike
// e2e/auth.spec.ts (static screens), this hits /api/v1/auth/* + real Supabase, so
// it runs under `pnpm start` with .env.local loaded (same webServer as the smoke).
//
// Precondition (§9): email confirmations must be OFF in the live Supabase project,
// so signUp returns a session immediately and the /intent -> /app step is reachable.
// Locally that is set in supabase/config.toml ([auth.email] enable_confirmations =
// false). If confirmations are ON, signup never returns a session and these specs
// hang at /intent — that's the documented demo precondition, not a test bug.
import { expect, test } from "@playwright/test";

// Unique credentials per run so reruns don't collide on "email already registered".
function freshEmail() {
  return `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}
const PASSWORD = "password1";

test("signup with email/password lands in /app, then signout returns to /welcome", async ({
  page,
}) => {
  const email = freshEmail();

  await page.goto("/signup");
  await page.getByLabel("Full name").fill("E2E Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: /create account/i }).click();

  // Confirmations are OFF for the demo (§9): signup returns a session, so the
  // /intent step is reachable and /app loads behind the proxy guard.
  await expect(page).toHaveURL(/\/intent$/);
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/app$/);
  // By role, not text: after a client-side navigation Next's route announcer
  // (#__next-route-announcer__) echoes the page's h1 when the streamed title isn't
  // set yet, so getByText would match twice once it fills (~100ms on staging).
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // In-app sign-out (on Profile) clears the session and replaces to /welcome.
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/welcome$/);

  // Back does not bring a signed-in screen up again.
  await page.goBack();
  await expect(page).toHaveURL(/\/signin/);

  // The /app guard now redirects an anon visit back to signin.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/signin/);
});

test("an existing account can sign in to /app", async ({ page }) => {
  const email = freshEmail();

  // Register first (same path as above), then sign out to test a clean sign-in.
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("E2E Returning");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/intent$/);
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/welcome$/);

  // Now sign in fresh.
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await expect(page).toHaveURL(/\/app$/);
});

// A browser fills in a saved password before the page's JavaScript has started.
test("what was filled in while the page loaded signs in", async ({ page, context }) => {
  const email = freshEmail();
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Early Typer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/intent$/);
  await context.clearCookies();

  let start = () => {};
  const held = new Promise<void>((resolve) => (start = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/signin", { waitUntil: "commit" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await expect(page.getByRole("button", { name: /log in/i })).toBeDisabled();
  start();
  await page.getByRole("button", { name: /log in/i }).click();
  await expect(page).toHaveURL(/\/intent$/);
});

test("bad credentials show an inline error and stay on /signin", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(freshEmail());
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: /log in/i }).click();

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/signin$/);
});

test("looking at venue setup changes nothing, and a player stays on the player side", async ({
  page,
}) => {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("E2E Undecided");
  await page.getByLabel("Email").fill(freshEmail());
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/intent$/);

  await page.getByRole("link", { name: /own or run a venue/i }).click();
  await expect(page.getByRole("heading", { name: "Set up your venue account" })).toBeVisible();
  // still undecided, so the owner's pages lead back to setup
  await page.goto("/venue");
  await expect(page).toHaveURL(/\/venue\/setup$/);

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/intent$/);
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/app$/);
  // Home's own content, not its placeholder: only then is the account saved as a player's
  await expect(page.getByRole("heading", { name: "No games yet" })).toBeVisible();
  await page.goto("/venue/setup");
  await expect(page).toHaveURL(/\/app$/);
});
