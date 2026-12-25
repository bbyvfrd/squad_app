// e2e/places.spec.ts
// Google Maps, for the server with its keys: place search and the map. Both are stand-ins
// (helpers/google.ts), so what is tested is everything on our side of them.
import { expect, test, type Page } from "@playwright/test";
import {
  api,
  cleanUp,
  createGame,
  dayInBaku,
  overflowing,
  setTheme,
  withUsers,
} from "./helpers/booking";
import { expectAccessible } from "./helpers/axe";
import { googleFinds, googleReady, showMaps, type FoundPlace } from "./helpers/google";
import { listVenue, setUpVenue, venueName } from "./helpers/venues";

test.afterEach(cleanUp);
test.slow();

const STADIUM: FoundPlace = {
  id: "ChIJe2e-stadium",
  name: "Old Town Stadium",
  area: "Shore Avenue, Baku",
  address: "2 Shore Avenue",
  city: { key: "baku", name: "Baku" },
  point: { lat: 40.3973, lng: 49.8525 },
};
type Saved = {
  game: {
    locationText: string;
    point: FoundPlace["point"];
    googlePlace: { id: string; ownSpot: boolean } | null;
  };
};

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const saved = async (page: Page) => {
  const id = page.url().split("/").at(-1);
  return (await api<Saved>(page, "GET", `/api/v1/games/${id}`)).game;
};

test("a game is created at a place from Google Maps, and its pin can be moved", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await setTheme(page, "dark");
    await showMaps(page, "google");
    await googleFinds(page, STADIUM);
    await page.goto("/app/games/new");
    await button(page, "Football").click();
    await page.getByLabel("Title").fill("E2E at a stadium");
    await page.getByLabel("Date").fill(dayInBaku(12));
    await page.getByLabel("Start time").fill("19:30");

    // The keyboard of a phone comes with the focus, so not before the box is tapped.
    await button(page, /add a location/i).click();
    const screen = page.getByRole("dialog");
    // the box also names venues while one is listed
    const search = screen.getByRole("textbox", { name: /place or address$/i });
    await expect(search).toBeVisible();
    await expect(search).not.toBeFocused();
    await search.fill("stadium");
    const hit = screen.getByRole("button", { name: /^Old Town Stadium/ });
    await expect(hit).toBeVisible();
    await expect(screen.getByRole("heading", { name: "Google Maps" })).toBeVisible();
    await expect(screen.getByRole("button", { name: /^Use "/ })).toHaveCount(0);
    await expectAccessible(page, "place search");
    expect(await overflowing(page)).toEqual([]);

    await hit.click();
    await expect(screen.getByLabel("Name")).toHaveValue(STADIUM.name);
    await expect(screen.getByText(STADIUM.address!)).toBeVisible();
    await expect(screen.getByRole("combobox", { name: /^City/ })).toHaveValue("baku");
    await googleReady(page);
    await expectAccessible(page, "checking a place");
    expect(await overflowing(page)).toEqual([]);
    await screen.getByLabel("Name").fill("Stadium, back pitch");
    await screen.getByRole("button", { name: "Use this place" }).click();
    await expect(page.getByRole("group", { name: "Location" })).toContainText(
      "2 Shore Avenue, Baku",
    );
    await button(page, "Create game").click();
    await expect(page.getByRole("heading", { name: "E2E at a stadium" })).toBeVisible();
    const { id, point } = STADIUM;
    expect(await saved(page)).toMatchObject({
      locationText: "Stadium, back pitch",
      point,
      googlePlace: { id, ownSpot: false },
    });

    // The address isn't ours to keep, so it comes from Google when the map is opened.
    await page.locator(".mp-small").scrollIntoViewIfNeeded();
    await googleReady(page);
    await button(page, "Open the map of Stadium, back pitch").click();
    await expect(page.getByRole("dialog").getByText("2 Shore Avenue, Baku")).toBeVisible();
    await page.keyboard.press("Escape");

    // Another spot, from where it is now.
    const game = page.url();
    await page.goto(`${game}/edit`);
    await button(page, "Change location").click();
    await screen.getByRole("button", { name: "Move the pin" }).click();
    await googleReady(page);
    const map = (await page.locator(".e2e-google").last().boundingBox())!;
    await page.mouse.click(map.x + map.width / 2 + 60, map.y + map.height / 2);
    await screen.getByRole("button", { name: "Set this spot" }).click();
    await screen.getByRole("button", { name: "Use this place" }).click();
    await button(page, "Save changes").click();
    await expect(page).toHaveURL(game);
    const moved = await saved(page);
    expect(moved.googlePlace).toEqual({ id, ownSpot: true });
    expect(moved.point.lat).toBeCloseTo(point.lat, 4);
    expect(moved.point.lng).toBeGreaterThan(point.lng);
    expect(moved.point.lng - point.lng).toBeLessThan(0.01);
  });
});

test("a venue on Google's map leads to a new game there", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    const name = venueName();
    await listVenue(owner, { name, point: STADIUM.point });
    await player.setViewportSize({ width: 390, height: 844 });
    await showMaps(player, "google");
    await player.goto(`/app/venues?${new URLSearchParams({ q: name, view: "map" })}`);
    await googleReady(player);
    const pin = button(player, name);
    await pin.click();
    const cards = player.locator(".mp-panel");
    await expect(cards).toBeFocused();
    await expectAccessible(player, "a venue on the map");

    // Google's name at the bottom of its map stays in sight, and so does the pin.
    const map = (await player.locator(".e2e-google").boundingBox())!;
    const panel = (await cards.boundingBox())!;
    expect(Math.abs(map.y + map.height - panel.y)).toBeLessThanOrEqual(1);
    const spot = (await pin.boundingBox())!;
    expect(spot.y).toBeGreaterThanOrEqual(map.y);
    expect(spot.y + spot.height).toBeLessThanOrEqual(panel.y);

    await cards.getByRole("link", { name: `Create game at ${name}` }).click();
    await expect(player.getByRole("group", { name: "Location" })).toContainText(name);
    await expect(player.getByRole("link", { name: "Back" })).toBeVisible();
  });
});

test("an owner fills in the address from Google Maps", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 1, async (owner) => {
    await setUpVenue(owner);
    await showMaps(owner, "google");
    await googleFinds(owner, STADIUM);
    await owner.goto("/venue/listings/new");
    await button(owner, "Find it on Google Maps").click();
    const screen = owner.getByRole("dialog", { name: "Find your venue" });
    await screen.getByRole("textbox", { name: "Place or address" }).fill("stadium");
    await screen.getByRole("button", { name: /^Old Town Stadium/ }).click();
    await expect(screen).toBeHidden();
    await expect(owner.getByLabel("Name")).toHaveValue(STADIUM.name);
    await expect(owner.getByLabel("Address")).toHaveValue(STADIUM.address!);
    await expect(owner.getByLabel("City")).toHaveValue("baku");
    await expect(button(owner, "Change the spot")).toBeVisible();
    await expectAccessible(owner, "a venue found on Google Maps");
  });
});

test("a map that Google refuses leaves the list", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    const day = dayInBaku(8);
    await createGame(page, {
      title: "Refused map",
      sport: "gym",
      startsAt: `${day}T19:30:00+04:00`,
      point: STADIUM.point,
      locationText: STADIUM.name,
    });
    await showMaps(page, "google");
    await page.goto(`/app/games?sport=gym&day=${day}&view=map`);
    await googleReady(page);
    // what Google calls for a wrong key, or an address the key isn't for
    await page.evaluate(() => (window as unknown as { gm_authFailure(): void }).gm_authFailure());
    const notice = page.locator(".mp-notice");
    await expect(notice.getByText("The map didn't load")).toBeVisible();
    await notice.getByRole("link", { name: "Show list" }).click();
    await expect(page.getByRole("link", { name: /Refused map/ })).toBeVisible();
  });
});
