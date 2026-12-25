// e2e/maps.spec.ts
// The free map, for an installation without a key for Google's (places.spec.ts has that one).
// It is drawn with WebGL, which playwright.config.ts turns off for the other specs.
import { expect, test, type Page } from "@playwright/test";
import {
  api,
  cleanUp,
  createGame,
  dayInBaku,
  namePlace,
  overflowing,
  setTheme,
  acceptPlace,
  withUsers,
} from "./helpers/booking";
import { expectAccessible } from "./helpers/axe";
import { showMaps } from "./helpers/google";
import { loseTiles, mapReady, serveTiles } from "./helpers/map";
import { listVenue, setUpVenue, venueName } from "./helpers/venues";

test.use({ launchOptions: {} });
test.afterEach(cleanUp);
test.slow(); // software rendering on CI runners

const PHONE = { width: 390, height: 844 };
const BAKU = { lat: 40.3776, lng: 49.854 };
const NEAR = { lat: 40.3786, lng: 49.8555 }; // about 170 m away
const GANJA = { lat: 40.6828, lng: 46.3606 };

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const link = (page: Page, name: string | RegExp) => page.getByRole("link", { name });
const cards = (page: Page) => page.locator(".mp-panel");

test("a player finds a game on the map, opens it, and comes back to the map as it was", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    await page.setViewportSize(PHONE);
    await showMaps(page, "free");
    await serveTiles(page);
    const day = dayInBaku(9);
    const startsAt = `${day}T19:30:00+04:00`;
    const make = (title: string, point?: typeof BAKU) =>
      createGame(page, { title, sport: "gym", startsAt, locationText: "School yard", point });
    const [here, near] = [await make("Map here", BAKU), await make("Map near", NEAR)];
    await make("Map same spot", NEAR);
    await make("Map without a spot");

    await page.goto(`/app/games?sport=gym&day=${day}`);
    await link(page, "Show map").click();
    await expect(page).toHaveURL(/view=map/);
    await mapReady(page);
    await expect(page.getByText("3 of 4 on the map")).toBeVisible();
    // the map ends where the tabs begin, and the page itself doesn't scroll
    const [map, tabs] = [
      page.locator(".mp-stage"),
      page.getByRole("navigation", { name: "Primary" }),
    ];
    const bottom = await map.evaluate((el) => el.getBoundingClientRect().bottom);
    const top = await tabs.evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(bottom - top)).toBeLessThanOrEqual(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
    ).toBeLessThanOrEqual(1);
    await expectAccessible(page, "/app/games on the map");

    await button(page, "2 games at School yard").click();
    await expect(cards(page).getByRole("link")).toHaveCount(2);
    await expectAccessible(page, "/app/games with a pin open");
    await cards(page)
      .getByRole("link", { name: /Map near/ })
      .click();
    await expect(page).toHaveURL(near.url);
    await link(page, "Back").click();
    await expect(page).toHaveURL(/view=map/);
    await expect(cards(page).getByRole("link")).toHaveCount(2);

    // Another pin is one tap away, also while the cards are open.
    await button(page, /^Map here, Gym/).click();
    await expect(cards(page).getByRole("link")).toHaveCount(1);
    await expect(cards(page).getByRole("link")).toHaveAttribute("href", here.url);
    await page.keyboard.press("Escape");
    await expect(cards(page)).toHaveCount(0);

    // Far away the pins become one, and a tap on it comes back.
    for (let i = 0; i < 3; i++) {
      await button(page, "Zoom out").click();
      await page.waitForTimeout(400);
    }
    await button(page, "3 games").click();
    await expect(button(page, "2 games at School yard")).toBeVisible();

    await link(page, "Show list").click();
    await expect(page.getByText("Soonest first")).toBeVisible();
  });
});

test("the map says where the player is only when asked, and goes on without it", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    await page.setViewportSize(PHONE);
    await showMaps(page, "free");
    await serveTiles(page);
    const day = dayInBaku(10);
    await createGame(page, {
      title: "Map distance",
      sport: "gym",
      startsAt: `${day}T19:30:00+04:00`,
      locationText: "School yard",
      point: BAKU,
    });
    await page.goto(`/app/games?sport=gym&day=${day}&view=map`);
    await mapReady(page);
    await button(page, "My location").click();
    await expect(page.getByText(/^Location is off for this site/)).toBeVisible();

    await page.context().grantPermissions(["geolocation"]);
    await page.context().setGeolocation({ latitude: 40.3866, longitude: BAKU.lng });
    await button(page, "My location").click();
    await expect(page.getByRole("img", { name: "You are here" })).toBeVisible();
    await button(page, /^Map distance/).click();
    await expect(page.getByText("1.0 km from you")).toBeVisible();
  });
});

test("a map that can't load says so and comes when it can", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await showMaps(page, "free");
    const day = dayInBaku(11);
    const game = await createGame(page, {
      title: "Map offline",
      sport: "gym",
      startsAt: `${day}T19:30:00+04:00`,
      locationText: "School yard",
      point: BAKU,
    });
    const failed = page.getByText("The map didn't load");

    // no tiles
    await loseTiles(page);
    await page.goto(`/app/games?sport=gym&day=${day}&view=map`);
    await expect(failed).toBeVisible();
    await expectAccessible(page, "/app/games, no map");
    await expect(page.locator(".mp-notice").getByRole("link", { name: "Show list" })).toBeVisible();
    await page.unrouteAll();
    await serveTiles(page);
    await button(page, "Try again").click();
    await mapReady(page);
    await expect(button(page, /^Map offline/)).toBeVisible();
    expect(await overflowing(page)).toEqual([]);

    // not even the map's own code
    await page.goto("/app");
    let blocked = 0;
    await page.route("**/_next/static/**", async (route) => {
      const response = await route.fetch();
      const size = (await response.body()).length;
      if (size > 400_000) return (blocked++, route.abort());
      return route.fulfill({ response });
    });
    await page.goto(game.url);
    await page.locator(".mp-small").scrollIntoViewIfNeeded();
    await expect(failed).toBeVisible();
    expect(blocked).toBeGreaterThan(0);
    await page.unrouteAll();
    await serveTiles(page);
    await button(page, "Try again").click();
    await mapReady(page);
  });
});

test("the exact spot is set on the map for a game and for a venue", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 2, async (player, owner) => {
    for (const page of [player, owner]) {
      await page.setViewportSize(PHONE);
      await showMaps(page, "free");
      await serveTiles(page);
      await setTheme(page, "dark");
    }
    // A game at a typed place.
    await player.goto("/app/games/new");
    await button(player, "Gym / Fitness").click();
    await player.getByLabel("Title").fill("Map picked");
    await player.getByLabel("Date").fill(dayInBaku(12));
    await player.getByLabel("Start time").fill("19:30");
    await namePlace(player, "Old gym");
    await player.getByRole("combobox", { name: /^City/ }).selectOption({ label: "Ganja" });
    await button(player, "Put a pin on the map").click();
    await pick(player, "Place the pin", 30, -60);
    await expect(player.getByRole("combobox", { name: /^City/ })).toHaveValue("ganja");
    await acceptPlace(player);
    await expectAccessible(player, "/app/games/new with a spot");
    await button(player, /^create game$/i).click();
    await expect(player).toHaveURL(/\/app\/games\/[0-9a-f-]{36}$/);
    const id = player.url().split("/").at(-1);
    const { game } = await api<{ game: { point: typeof GANJA } }>(
      player,
      "GET",
      `/api/v1/games/${id}`,
    );
    expect(Math.abs(game.point.lat - GANJA.lat)).toBeLessThan(0.1);
    expect(Math.abs(game.point.lng - GANJA.lng)).toBeLessThan(0.1);

    // Its page shows it, and leads there.
    await player.locator(".mp-small").scrollIntoViewIfNeeded();
    await mapReady(player);
    await expectAccessible(player, "a game with a map");
    await button(player, "Open the map of Old gym").click();
    const large = player.getByRole("dialog", { name: "Old gym" });
    await expect(large.getByText("Ganja")).toBeVisible();
    await mapReady(player);
    await expectAccessible(player, "the large map");
    await large.getByRole("button", { name: "Directions" }).click();
    await expect(large.getByRole("link", { name: "Google Maps" })).toHaveAttribute(
      "href",
      `https://www.google.com/maps/dir/?api=1&destination=${game.point.lat}%2C${game.point.lng}`,
    );
    await expectAccessible(player, "the map apps");
    await player.keyboard.press("Escape"); // the sheet, not the map under it
    await expect(large.getByRole("link", { name: "Google Maps" })).toBeHidden();
    await expect(large).toBeVisible();
    await player.keyboard.press("Escape");
    await expect(large).toBeHidden();
    await expect(button(player, "Open the map of Old gym")).toBeFocused();

    // A venue.
    await setUpVenue(owner);
    const name = venueName();
    await listVenue(owner, { name });
    await owner.goto("/venue");
    await link(owner, `Edit ${name}`).click();
    await button(owner, "Set on the map").click();
    await pick(owner, "Exact spot", -40, 40);
    await expect(button(owner, "Change the spot")).toBeFocused();
    await button(owner, "Preview").click();
    await expect(owner.locator(".mp-still")).toBeVisible();
    await button(owner, "Save changes").click();
    await expect(owner.getByText("Changes saved")).toBeVisible();
    await player.goto(`/app/venues?${new URLSearchParams({ q: name, view: "map" })}`);
    await mapReady(player);
    await button(player, name).click();
    await cards(player).locator("a.vv-card").click();
    await expect(button(player, "Directions")).toBeVisible();
  });
});

// Chooses a spot that many pixels from the middle of the map, in two steps as a person would.
async function pick(page: Page, screen: string, x: number, y: number) {
  const map = page.getByRole("dialog", { name: screen });
  await mapReady(page);
  // the button changes colour once the map is ready: axe judges what it sees halfway too
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  await expectAccessible(page, "choosing the spot");
  await expect(map.getByRole("button", { name: "Set this spot" })).toHaveCount(0);
  const box = (await map.locator("canvas").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + x, box.y + box.height / 2 + y);
  await map.getByRole("button", { name: "Set this spot" }).click();
  await expect(map).toBeHidden();
}
