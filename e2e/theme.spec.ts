// e2e/theme.spec.ts
import { expect, test } from "@playwright/test";
import { authenticate } from "./helpers/auth";
import { arrived } from "./helpers/booking";

const LIGHT_BG = "rgb(235, 231, 219)"; // --linen-200 Warm Linen
const DARK_BG = "rgb(12, 24, 32)"; // --steel-800

// The /app proxy guard bounces anonymous visitors to /signin, so the theme proofs
// (Profile holds the Light / Dark choice) need a real session
// first — minted via the shared authenticate() helper (see e2e/helpers/auth.ts).

test("light is the default and uses the warm linen page", async ({ page, baseURL }) => {
  await authenticate(page, baseURL);
  await page.goto("/app");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_BG);
  await arrived(page); // the placeholder's heading goes when the page takes its place
  const font = await page.locator("main h1").evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font).toMatch(/Montserrat/i);
  await page.screenshot({ path: "test-results/proof-light.png", fullPage: true });
});

test("dark theme applies without a light flash", async ({ page, baseURL }) => {
  await authenticate(page, baseURL);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/app", { waitUntil: "domcontentloaded" });
  // next-themes' pre-hydration script must have set the attribute already.
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_BG);
  await page.screenshot({ path: "test-results/proof-dark.png", fullPage: true });
});

test("toggle switches theme from Profile", async ({ page, baseURL }) => {
  await authenticate(page, baseURL);
  await page.goto("/app");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("link", { name: "Profile" }).click();
  // ThemeChoice is a Segmented: a radiogroup of role="radio" buttons.
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
