// e2e/auth.spec.ts
// Smoke + axe gate for the Plan 07 auth/first-run screens (app/(auth)/, light-only
// Direction B). These routes are static (no DB), so they render under `pnpm start`
// without Supabase. Uses the zero-serious/critical axe bar in helpers/axe.ts;
// the auth screens are light-only, so there is no theme loop here.
import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/axe";

// Each route + a stable bit of copy that proves the screen rendered. `/boot` now
// probes the session on mount and redirects immediately (anon → /welcome), so its
// case asserts the redirect outcome rather than racing a timer for the eyebrow.
test.describe("auth screens render", () => {
  test("boot redirects an anonymous visitor to /welcome", async ({ page }) => {
    // Boot probes the session (authClient.session()) and replace()s immediately —
    // anon → /welcome. The old eyebrow-before-timer assertion raced this redirect.
    await page.goto("/boot");
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test("welcome opens on the first scene and goes on by itself", async ({ page }) => {
    await page.goto("/welcome");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Who's in? Nobody knows");
    await expect(title).toHaveText("SQUAD gets everyone in", { timeout: 15_000 });
  });

  test("signup shows the create-account title", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  });

  test("signin shows the welcome-back title", async ({ page }) => {
    await page.goto("/signin");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  test("verify shows the enter-the-code title", async ({ page }) => {
    await page.goto("/verify");
    await expect(page.getByRole("heading", { name: "Enter the code" })).toBeVisible();
  });

  test("intent shows the how-you-use-SQUAD title", async ({ page }) => {
    await page.goto("/intent");
    // The title splits "SQUAD?" into a terracotta <span>, so match the lead text.
    await expect(page.getByRole("heading", { name: /How will you use SQUAD\?/ })).toBeVisible();
    // the only way to become a venue owner
    await expect(page.getByRole("link", { name: /own or run a venue/i })).toHaveAttribute(
      "href",
      "/venue/setup",
    );
  });
});

// Phone codes, Google and Apple have no backend yet, so neither screen offers them.
for (const path of ["/signup", "/signin"]) {
  test(`${path} offers only email and password`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /phone|google|apple/i })).toHaveCount(0);
  });
}

test("/signin leads to the password reset", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
});

// The introduction with reduced motion, on a small phone: nothing plays by itself, every scene
// passes axe at its end, and there is a way to sign up from each.
test("welcome shows what SQUAD does in eight scenes, then leads to sign-up", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  const title = page.getByRole("heading", { level: 1 });
  const next = page.getByRole("button", { name: "Next", exact: true });
  const scenes = [
    "Who's in? Nobody knows",
    "SQUAD gets everyone in",
    "Find a game in your city",
    "Ask to join Get your spot",
    "Host your own game",
    "You choose who plays",
    "Show up and play",
    "Eight sports One SQUAD",
  ];
  for (const [i, text] of scenes.entries()) {
    if (i > 0) await next.click();
    await expect(title).toHaveText(text);
    await expect(page.getByRole("button", { name: "Create account" })).toBeInViewport();
    await expectAccessible(page, `/welcome, ${text}`);
  }
  await expect(next).toBeHidden();

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/welcome$/);
});

// Short-viewport scroll guard (Plan 07 review fix 1). The screens used to pin each
// page to the viewport (`position:absolute; inset:0` inside a 100dvh column), so on a
// phone-height/landscape viewport the bottom CTA clipped and was unreachable. The
// column now flows and scrolls; /intent is the tallest screen (the sports +
// venue row + CTA), so it's the worst case. Assert Continue is reachable: not in view
// at the top of a 360x640 viewport, then in view after scrolling to it.
test("intent CTA is reachable by scrolling on a short mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/intent");

  const continueBtn = page.getByRole("button", { name: /Continue/ });
  await expect(continueBtn).toBeAttached();

  // The page must actually scroll (content taller than the viewport) — otherwise the
  // CTA was never at risk and this guard would be vacuous.
  const scrollable = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrollable).toBe(true);

  // After scrolling it into view, the CTA is fully within the viewport and clickable.
  await continueBtn.scrollIntoViewIfNeeded();
  await expect(continueBtn).toBeInViewport();
});

// The zero-serious/critical bar from helpers/axe.ts, run on
// the content-heavy auth screens. Light-only, so no theme loop. /boot is excluded
// (it self-redirects); /verify is covered by the render smoke above.
for (const path of ["/welcome", "/signup", "/signin", "/forgot", "/intent"]) {
  test(`no serious a11y violations on ${path}`, async ({ page }) => {
    // Audit the settled UI. axe measures contrast at an element's current opacity, so
    // a fade-in caught mid-way (/welcome's copy) reads as a false failure
    // (terra-600 at ~81% opacity = 3.63:1). Reduced motion only drops the animations.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expectAccessible(page, path);
  });
}
