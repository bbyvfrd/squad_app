// e2e/helpers/map.ts
import { expect, type Page } from "@playwright/test";

const TILES = "https://tiles.openfreemap.org";

// Stands in for the tile server: a map of empty land. Tests must not depend on a free service
// that promises nothing, or load it.
export async function serveTiles(page: Page) {
  await page.route(`${TILES}/**`, (route) => {
    const headers = { "access-control-allow-origin": "*" };
    if (!route.request().url().endsWith("/planet")) return route.fulfill({ headers, body: "" });
    return route.fulfill({
      headers,
      json: {
        tilejson: "3.0.0",
        tiles: [`${TILES}/planet/{z}/{x}/{y}.pbf`],
        minzoom: 0,
        maxzoom: 14,
        attribution: '<a href="https://openfreemap.org">OpenFreeMap</a>',
      },
    });
  });
}

export const loseTiles = (page: Page) => page.route(`${TILES}/**`, (route) => route.abort());

// The map is drawn, and nothing covers it.
export async function mapReady(page: Page) {
  await expect(page.locator(".mp-frame[aria-busy=false] canvas").last()).toBeVisible();
  await expect(page.locator(".mp-notice")).toHaveCount(0);
}
