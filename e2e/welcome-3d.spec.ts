// e2e/welcome-3d.spec.ts
// The one spec whose browser may draw in 3D: see launchOptions in playwright.config.ts.
import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/axe";

test.use({ launchOptions: {} });

// The onboarding scenes are WebGL. Reduced motion draws each one as a single still (its last
// frame), so this proves all three build, compile and paint without waiting out the takes.
test("welcome draws a 3D scene on every slide", async ({ page }) => {
  test.slow(); // software rendering on CI runners
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  for (const [scene, lastPhase] of [
    ["planet", "3"],
    ["locker", "1"],
    ["weekly", "1"],
  ]) {
    const stage = page.locator(`.ob-${scene}`);
    await expect(stage).toHaveClass(/is-live/, { timeout: 30_000 });
    await expect(stage).toHaveAttribute("data-phase", lastPhase);
    await expectAccessible(page, `/welcome, ${scene}`);
    if (scene !== "weekly") await page.getByRole("button", { name: "Next" }).click();
  }
  expect(errors).toEqual([]);
});
