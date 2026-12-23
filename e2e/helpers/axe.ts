import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// The bar for every screen: no serious or critical violations. Soft, so one run of a
// test that walks several screens reports all of them.
export async function expectAccessible(page: Page, screen: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect.soft(serious, `${screen}: ${JSON.stringify(serious, null, 2)}`).toEqual([]);
}
