// e2e/venues.spec.ts
import { expect, request, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import {
  api,
  arrived,
  cleanUp,
  cleanUpLater,
  createGame,
  dayInBaku,
  holdPages,
  openPlaceholder,
  overflowing,
  setTheme,
  shapes,
  tomorrowInBaku,
  withUsers,
} from "./helpers/booking";
import { createAccount } from "./helpers/auth";
import { expectAccessible } from "./helpers/axe";
import { showMaps } from "./helpers/google";
import { listVenue, setUpVenue, venueName } from "./helpers/venues";

test.afterEach(cleanUp);

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const link = (page: Page, name: string | RegExp) => page.getByRole("link", { name });
// in the list, where its photos lead there too and another link under it creates a game there
const cards = (page: Page) => page.locator("a.vv-big-body");
const card = (page: Page, name: string) => cards(page).filter({ hasText: name });
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name });
const dialog = (page: Page) => page.getByRole("dialog");

test("an owner lists a venue, a player creates a game there, and it keeps its place after removal", async ({
  browser,
  baseURL,
  page: owner,
}) => {
  test.slow(); // both sides, one after the other
  const draft = venueName();
  const name = `${draft} Park`;
  const address = "12 Shore Street, Sabail";

  // The owner signs up and sets up.
  await owner.goto("/signup");
  await owner.getByLabel("Full name").fill("E2E Owner");
  await owner.getByLabel("Email").fill(`${draft.replace(/\W/g, "-").toLowerCase()}@example.com`);
  await owner.getByLabel("Password", { exact: true }).fill("password1");
  await createAccount(owner);
  await expect(owner).toHaveURL(/\/intent$/);
  await cleanUpLater(owner.context());
  await link(owner, /own or run a venue/i).click();
  await owner.getByLabel("Business name").fill("E2E Sports");
  await owner.getByLabel("Phone").fill("+994 00 555 01 99");
  await button(owner, "Continue").click();

  // Publishes a listing. The phone from setup is filled in.
  await expect(owner).toHaveURL(/\/venue\/listings\/new$/);
  await owner.getByLabel("Name").fill(draft);
  await button(owner, "Football").click();
  await owner.getByLabel("City").selectOption({ label: "Baku" });
  await owner.getByLabel("Address").fill(address);
  await button(owner, "Publish venue").click();
  await expect(owner).toHaveURL(/\/venue$/);
  await expect(owner.getByText("Venue published")).toBeVisible();

  // Changes the name, looks at it before saving, and comes back to it as it was.
  await link(owner, `Edit ${draft}`).click();
  await owner.getByLabel("Name").fill(name);
  await button(owner, "Preview").click();
  await expect(heading(owner, name)).toBeVisible();
  await button(owner, "Edit").click();
  await expect(owner.getByLabel("Name")).toHaveValue(name);
  await button(owner, "Preview").click();
  await expect(heading(owner, name)).toBeVisible();
  await owner.goBack(); // the phone's own Back does the same
  await expect(owner.getByLabel("Name")).toHaveValue(name);
  await button(owner, "Save changes").click();
  await expect(owner).toHaveURL(/\/venue$/);
  await expect(link(owner, `Edit ${name}`)).toBeVisible();

  await withUsers(browser, baseURL, 1, async (player) => {
    // The player finds it and creates a game there.
    await player.goto("/app");
    await player.getByRole("link", { name: "Venues", exact: true }).click();
    await player.getByLabel("Search venues").fill(name);
    await expect(player).toHaveURL(/[?&]q=/);
    await card(player, name).click();
    await expect(heading(player, name)).toBeVisible();
    const venuePath = new URL(player.url()).pathname;
    await link(player, "Create game here").click();
    await expect(player.getByRole("group", { name: "Location" })).toContainText(name);
    await button(player, "Football").click();
    await player.getByLabel("Title").fill("E2E at a venue");
    await player.getByLabel("Date").fill(tomorrowInBaku());
    await player.getByLabel("Start time").fill("19:30");
    await button(player, "Create game").click();
    await expect(heading(player, "E2E at a venue")).toBeVisible();
    await expect(link(player, name)).toHaveAttribute("href", venuePath);

    const gameUrl = player.url();

    // The owner removes it.
    await link(owner, `Edit ${name}`).click();
    await button(owner, "Remove venue").click();
    await dialog(owner).getByRole("button", { name: "Remove venue" }).click();
    await expect(owner).toHaveURL(/\/venue$/);
    await expect(heading(owner, "No venues yet")).toBeVisible();

    // The game keeps the place, which leads nowhere now.
    await player.goto(gameUrl);
    await expect(player.getByText(`${name}, ${address}`)).toBeVisible();
    await expect(link(player, name)).toHaveCount(0);
    await player.goto(venuePath);
    await expect(heading(player, "This venue is not available")).toBeVisible();
    await player.goto(`/app/venues?${new URLSearchParams({ q: name })}`);
    await expect(heading(player, "No venues match")).toBeVisible();
  });
});

// The phone's Back after setting up a venue account used to lead to the choice of sports, which
// such an account can't save.
test("Back from a new venue account leads to its venues, never to the sign-up screens", async ({
  page: owner,
}) => {
  const splash = owner.getByText("Warming up the pitch");
  await owner.goto("/welcome");
  await button(owner, "See how it works").click();
  await button(owner, "Skip").click();
  await owner.getByLabel("Full name").fill("E2E Owner");
  await owner
    .getByLabel("Email")
    .fill(`e2e-back-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`);
  await owner.getByLabel("Password", { exact: true }).fill("password1");
  await createAccount(owner);
  await expect(owner).toHaveURL(/\/intent$/);
  await cleanUpLater(owner.context());
  await link(owner, /own or run a venue/i).click();
  await expect(heading(owner, "Set up your venue account")).toBeVisible();

  // Nothing is saved yet, so Back still leads to the choice.
  await owner.goBack();
  await expect(heading(owner, /how will you use squad/i)).toBeVisible();
  await link(owner, /own or run a venue/i).click();
  await owner.getByLabel("Business name").fill("E2E Sports");
  await owner.getByLabel("Phone").fill("+994 00 555 01 99");
  await button(owner, "Continue").click();
  await expect(owner).toHaveURL(/\/venue\/listings\/new$/);
  await expect(owner.getByLabel("Name")).toBeVisible();

  // From here on it leads home, and the choice doesn't show on the way there either.
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await owner.route("**/api/v1/auth/session", async (route) => {
    await held;
    await route.continue();
  });
  await owner.goBack();
  await expect(splash).toBeVisible();
  await expect(heading(owner, /how will you use squad/i)).toHaveCount(0);
  answer();
  await expect(owner).toHaveURL(/\/venue$/);
  await expect(heading(owner, "No venues yet")).toBeVisible();

  // One more leaves the app: nothing of the sign-up is left behind it.
  await owner.goBack();
  await expect(owner).toHaveURL("about:blank");

  // An old link to one of those screens leads home too.
  await owner.goto("/signup");
  await expect(owner).toHaveURL(/\/venue$/);
});

// A finger drags the photos to the left, as far as `share` of their width.
async function swipe(page: Page, strip: Locator, share = 0.6) {
  const box = (await strip.boundingBox())!;
  const y = box.y + box.height / 2;
  const from = box.x + box.width * 0.85;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  await touch("touchStart", from);
  for (let step = 1; step <= 10; step++) {
    await touch("touchMove", from - (box.width * share * step) / 10);
  }
  await touch("touchEnd");
  await cdp.detach();
}

test("an owner adds photos and amenities, players swipe through them, and one is removed", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // both sides, one after the other
  // Larger than what is kept, as a phone's photos are.
  const photo = async (name: string, background: string) => ({
    name,
    mimeType: "image/jpeg",
    buffer: await sharp({ create: { width: 2400, height: 1800, channels: 3, background } })
      .jpeg()
      .toBuffer(),
  });
  const files = await Promise.all([
    photo("pitch.jpg", "#3a7d44"),
    photo("hall.jpg", "#8a5a3c"),
    photo("rooms.jpg", "#4a6fa5"),
  ]);
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    const venue = await listVenue(owner);
    const edit = `/venue/listings/${venue.id}/edit`;
    const loaded = (image: Locator) =>
      expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
        .toBeGreaterThan(0);
    const tile = (n: number, of: number) => button(owner, `Photo ${n} of ${of}`);

    // A file that is no picture is refused before anything is sent.
    await owner.setViewportSize({ width: 390, height: 844 });
    await owner.goto(edit);
    const input = owner.getByLabel("Photo files");
    // Again until it answers: a file chosen before the page is interactive goes nowhere.
    await expect(async () => {
      await input.setInputFiles({
        name: "notes.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from("not a picture"),
      });
      await expect(owner.getByText("Choose a JPEG, PNG or WebP photo")).toBeVisible({
        timeout: 1000,
      });
    }).toPass();

    // Three at once, the last of which becomes the cover.
    await input.setInputFiles(files);
    for (const n of [1, 2, 3]) await loaded(tile(n, 3).locator("img"));
    const last = await tile(3, 3).locator("img").getAttribute("src");
    await tile(3, 3).click();
    await expectAccessible(owner, "a photo's sheet");
    await dialog(owner).getByRole("button", { name: "Make it cover" }).click();
    await expect(tile(1, 3).locator("img")).toHaveAttribute("src", last!);
    await expect(tile(1, 3)).toBeFocused();
    await button(owner, "Showers").click();
    await button(owner, "Parking").click();
    await expectAccessible(owner, "form with photos");
    expect(await overflowing(owner)).toEqual([]);

    await button(owner, "Preview").click();
    await loaded(owner.getByAltText(`Photo 1 of 3, ${venue.name}`));
    await button(owner, "Save changes").click();
    await expect(owner).toHaveURL(/\/venue$/);
    await loaded(owner.locator(`img[src*="${venue.id}"]`).first());

    // The player swipes in the list and stays there. Only a tap opens the venue.
    await player.setViewportSize({ width: 390, height: 844 });
    const list = `/app/venues?${new URLSearchParams({ q: venue.name })}`;
    await player.goto(list);
    const strip = player.locator(".vv-strip-view");
    const photos = strip.locator("img");
    const shown = () => strip.evaluate((el) => el.scrollLeft / el.clientWidth);
    await loaded(photos.first());
    await expect(photos).toHaveCount(1); // the others wait for a swipe
    await expectAccessible(player, "list with photos");
    await swipe(player, strip);
    await expect.poll(shown).toBe(1);
    await loaded(photos.nth(1));
    await swipe(player, strip);
    await expect.poll(shown).toBe(2);
    await expect(player).toHaveURL(list);
    await strip.click();
    await expect(heading(player, venue.name)).toBeVisible();
    await expect(player.getByText("Showers")).toBeVisible();
    await expect(player.getByText("Parking")).toBeVisible();
    const hero = player.getByAltText(`Photo 1 of 3, ${venue.name}`);
    await loaded(hero);
    await expectAccessible(player, "venue with photos");

    // A tap there shows the whole photo, and the others beside it.
    await hero.click();
    const viewer = player.getByRole("dialog", { name: `Photos of ${venue.name}` });
    await expect(viewer.getByText("1 of 3")).toBeVisible();
    await expectAccessible(player, "a photo, whole");
    await player.keyboard.press("ArrowRight");
    await expect(viewer.getByText("2 of 3")).toBeVisible();
    await player.keyboard.press("Escape");
    await expect(hero).toHaveCount(1); // the viewer's copy is gone with it

    // Only signed-in people see them, and a browser keeps them.
    const address = (await hero.getAttribute("src"))!;
    const answer = () =>
      player.evaluate(async (url) => {
        const res = await fetch(url, { cache: "reload" });
        return { status: res.status, caching: res.headers.get("cache-control") };
      }, address);
    expect(await answer()).toEqual({
      status: 200,
      caching: "private, max-age=31536000, immutable",
    });
    const anyone = await request.newContext({ baseURL });
    expect((await anyone.get(address)).status()).toBe(401);
    await anyone.dispose();

    // The cover goes, and the next one takes its place.
    await owner.goto(edit);
    await expect(button(owner, "Showers")).toHaveAttribute("aria-pressed", "true");
    await tile(1, 3).click();
    await dialog(owner).getByRole("button", { name: "Remove photo" }).click();
    await expect(button(owner, "Add more")).toBeFocused();
    await button(owner, "Save changes").click();
    await expect(owner).toHaveURL(/\/venue$/);
    await player.reload();
    await expect(player.getByAltText(`Photo 1 of 2, ${venue.name}`)).toBeVisible();
    expect(await answer()).toMatchObject({ status: 404 });
  });
});

// Three tests and not one: each page takes about a second on a deployed app, and together they
// ran into the time limit there.
test("a player filters the games, opens one and comes back to the same list", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // many screens
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    await findByFilters(player, (await listVenue(owner)).id);
  });
});

test("a player searches from Home, opens what was found and comes back to it", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // many screens
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    await findBySearch(player, await listVenue(owner));
  });
});

test("a player narrows the venues, opens one and comes back to the same list", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // many screens
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    await narrowVenues(owner, player, venueName());
  });
});

// Clears the filters of an empty list on a slow connection: the list shows that it is updating
// until the plain one arrives.
async function clearFilters(player: Page, plain: "/app/games" | "/app/venues") {
  await player.route(`**${plain}?_rsc=*`, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue().catch(() => {});
  });
  const list = player.locator("[aria-busy]");
  await expect(list).toHaveAttribute("aria-busy", "false");
  await link(player, "Clear filters").click();
  await expect(list).toHaveAttribute("aria-busy", "true", { timeout: 1000 });
  await expect(player).toHaveURL(plain);
  await expect(list).toHaveAttribute("aria-busy", "false");
  await player.unrouteAll({ behavior: "ignoreErrors" });
}

// Narrows this owner's venues in the sheet, sorts them, opens one and comes back.
async function narrowVenues(owner: Page, player: Page, word: string) {
  const list = (name: string, amount: number, unit: "hour" | "visit") =>
    listVenue(owner, { name: `${word} ${name}`, price: { amount, unit } });
  await list("Arena", 90, "hour");
  const court = await list("Court", 40, "hour");
  await list("Pool", 12, "visit");
  const game = await createGame(player, { venueId: court.id });

  const box = player.getByLabel("Search venues");
  const found = cards(player);
  const names = async (...expected: string[]) => {
    await expect(found).toHaveCount(expected.length);
    for (const [i, name] of expected.entries()) {
      await expect(found.nth(i)).toContainText(`${word} ${name}`);
    }
  };
  const sheet = dialog(player);
  const show = sheet.getByRole("button", { name: /^Show/ });
  const searched = `/app/venues?${new URLSearchParams({ q: word })}`;

  await player.goto(searched);
  await names("Arena", "Court", "Pool");

  // The slider works by keyboard, and says its value in words.
  await button(player, "Filters").click();
  await expect(show).toHaveText("Show 3 venues");
  await sheet.getByRole("button", { name: "Per hour" }).click();
  await expect(show).toHaveText("Show 2 venues");
  const slider = sheet.getByRole("slider", { name: "Highest price" });
  await slider.focus();
  await player.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "Up to 5 ₼ per hour");
  for (let i = 0; i < 7; i++) await player.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", "Up to 40 ₼ per hour");
  await expect(show).toHaveText("Show 1 venue");
  await player.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Any price per hour");
  await player.keyboard.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", "Up to 145 ₼ per hour");
  await expect(player).toHaveURL(searched);

  // On a slow connection, a search typed while the sheet's list is coming keeps both.
  await player.route("**/app/venues?*", async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue().catch(() => {});
  });
  await show.click();
  await expect(button(player, "Filters, 1 on")).toBeVisible({ timeout: 1000 });
  await box.fill(`${word} court`);
  await expect(player).toHaveURL(
    `/app/venues?${new URLSearchParams({ q: `${word} court`, unit: "hour", maxPrice: "145" })}`,
  );
  await names("Court");
  await expect(box).toHaveValue(`${word} court`);
  await expect(box).toBeFocused();
  await player.unrouteAll({ behavior: "ignoreErrors" });

  // Lowest price: hourly first, then per visit. It isn't counted as a filter.
  await player.goto(searched);
  await button(player, "Filters").click();
  await sheet.getByRole("button", { name: "Lowest price" }).click();
  await show.click();
  await expect(player).toHaveURL(`${searched}&sort=price`);
  await names("Court", "Arena", "Pool");
  await expect(button(player, "Filters")).toHaveAccessibleName("Filters");

  await button(player, "Filters").click();
  await sheet.getByRole("button", { name: "Has upcoming games" }).click();
  await expect(show).toHaveText("Show 1 venue");
  await show.click();
  const filtered = `${searched}&games=1&sort=price`;
  await expect(player).toHaveURL(filtered);
  await names("Court");

  // Back keeps the filters and the order, also after a reload. The tab clears them.
  await found.click();
  await expect(heading(player, court.name)).toBeVisible();
  await player.reload();
  await expect(link(player, "Back")).toHaveAttribute("href", filtered);
  await link(player, "Back").click();
  await expect(player).toHaveURL(filtered);
  await names("Court");

  // Also from a game there, and after going round: the venue again, then the list.
  await found.click();
  await link(player, game.title).click();
  await expect(heading(player, game.title)).toBeVisible();
  await link(player, court.name).click();
  await expect(heading(player, court.name)).toBeVisible();
  await link(player, game.title).click();
  await expect(heading(player, game.title)).toBeVisible();
  await player.reload();
  await expect(link(player, "Back")).toHaveAttribute("href", court.url);
  await link(player, "Back").click();
  await expect(heading(player, court.name)).toBeVisible();
  await expect(link(player, "Back")).toHaveAttribute("href", filtered);
  await link(player, "Back").click();
  await expect(player).toHaveURL(filtered);
  await names("Court");

  await player.getByRole("navigation", { name: "Primary" }).getByText("Venues").click();
  await expect(player).toHaveURL("/app/venues");
  await expect(box).toHaveValue("");

  await player.goto(`${searched}+nothing`);
  await expect(heading(player, "No venues match")).toBeVisible();
  await clearFilters(player, "/app/venues");
  await expect(box).toHaveValue("");
}

// Finds a game at the venue, in Baku, by its day, sport and city, opens it and comes back.
async function findByFilters(player: Page, venueId: string) {
  const day = dayInBaku(11);
  const game = await createGame(player, {
    venueId,
    sport: "swimming",
    startsAt: `${day}T00:30:00+04:00`, // the day before in UTC
  });
  const days = player.getByRole("navigation", { name: "Filter by day" });
  const chosenDay = days.locator('[aria-current="page"]');
  const list = player.locator("[aria-busy]");

  await player.goto("/app/games");
  await expect(days.getByRole("link")).toHaveCount(14);

  // On a slow connection a filter answers at once, and a second one builds on it.
  await player.route("**/app/games?*", async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue().catch(() => {});
  });
  // exact: the game's own card can be on this page, and its name starts with the sport
  const swimming = player.getByRole("link", { name: "Swimming", exact: true });
  await swimming.click();
  await expect(swimming).toHaveAttribute("aria-current", "page", { timeout: 1000 });
  await expect(list).toHaveAttribute("aria-busy", "true", { timeout: 1000 });
  await days.getByRole("link").nth(11).click();
  await expect(chosenDay).toHaveCount(1, { timeout: 1000 });
  await expect(player).toHaveURL(`/app/games?sport=swimming&day=${day}`);
  await expect(list).toHaveAttribute("aria-busy", "false");
  await player.unrouteAll({ behavior: "ignoreErrors" });

  await button(player, "City: All cities").click();
  await dialog(player).getByRole("link", { name: "Baku" }).click();
  const outside = `/app/games?sport=swimming&city=baku&day=${day}`;
  await expect(player).toHaveURL(outside);

  // The sheet counts what its choices leave, and applies them together.
  await button(player, "Filters").click();
  const sheet = dialog(player);
  const show = sheet.getByRole("button", { name: /^Show/ });
  await expect(show).toHaveText(/^Show \d+ games?$/);
  await sheet.getByRole("button", { name: "Night" }).click();
  await sheet.getByRole("button", { name: "Amateur" }).click(); // the game is for all levels
  await sheet.getByRole("button", { name: "Has spots left" }).click();
  await expect(sheet.getByRole("status")).toHaveAttribute("aria-busy", "false");
  const counted = (await show.innerText()).match(/\d+/)![0];
  expect(Number(counted)).toBeGreaterThan(0);
  await expect(player).toHaveURL(outside);
  await show.click();
  const filtered = `${outside}&time=night&level=amateur&spots=1`;
  await expect(player).toHaveURL(filtered);
  const total = `${counted} open ${counted === "1" ? "game" : "games"}`;
  await expect(player.getByRole("heading", { name: total, exact: true })).toBeVisible();
  const filters = button(player, "Filters, 3 on");
  await expect(filters).toBeFocused();

  // Closing it drops what was changed.
  await filters.click();
  await sheet.getByRole("button", { name: "Night" }).click();
  await player.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(player).toHaveURL(filtered);
  await filters.click();
  await expect(sheet.getByRole("button", { pressed: true })).toHaveCount(3);
  await sheet.getByRole("button", { name: "Close" }).click();

  // Back keeps the filters, also after a reload.
  await link(player, game.title).click();
  await expect(heading(player, game.title)).toBeVisible();
  await player.reload();
  // The server can't know the list: Back in its placeholder leads to the plain one.
  await expect(link(player, "Back")).toHaveAttribute("href", filtered);
  await link(player, "Back").click();
  await expect(player).toHaveURL(filtered);
  await expect(link(player, game.title)).toBeVisible();

  // Also from the game's venue, by way of the game.
  await link(player, game.title).click();
  await player.locator(`a[href="/app/venues/${venueId}"]`).click();
  await expect(player).toHaveURL(`/app/venues/${venueId}`);
  await expect(link(player, "Back")).toHaveAttribute("href", game.url);
  await link(player, "Back").click();
  await expect(heading(player, game.title)).toBeVisible();
  await expect(link(player, "Back")).toHaveAttribute("href", filtered);
  await link(player, "Back").click();
  await expect(player).toHaveURL(filtered);
  await expect(link(player, game.title)).toBeVisible();

  await button(player, "City: Baku").click();
  await dialog(player).getByRole("link", { name: "Ganja" }).click();
  await expect(link(player, game.title)).toHaveCount(0);
  await expect(heading(player, "No games match")).toBeVisible();
  await clearFilters(player, "/app/games");
  await player.goBack();
  await expect(button(player, "City: Ganja")).toBeVisible();

  // The chosen day again shows all days, and the tab clears the rest.
  await chosenDay.click();
  await expect(player).toHaveURL(
    "/app/games?sport=swimming&city=ganja&time=night&level=amateur&spots=1",
  );

  // Reset leaves the filters outside the sheet alone.
  await filters.click();
  await sheet.getByRole("button", { name: "Reset" }).click();
  await show.click();
  await expect(player).toHaveURL("/app/games?sport=swimming&city=ganja");
  await player.getByRole("navigation", { name: "Primary" }).getByText("Games").click();
  await expect(player).toHaveURL("/app/games");
  await expect(button(player, "City: All cities")).toBeVisible();

  // An item that wasn't opened from a list leads to the plain one.
  await player.goto(game.url);
  await link(player, "Back").click();
  await expect(player).toHaveURL("/app/games");
}

// Finds the venue and its games from Home, opens both and comes back to the same results.
async function findBySearch(player: Page, venue: { id: string; name: string }) {
  for (let i = 0; i < 7; i++) {
    const startsAt = `${dayInBaku(12)}T1${i}:00:00+04:00`;
    await createGame(player, { venueId: venue.id, startsAt });
  }
  const box = player.getByRole("textbox", { name: "Search games, venues and sports" });
  const games = player.getByRole("region", { name: "Games" }).locator('a[href^="/app/games/"]');
  const found = `/app/search?${new URLSearchParams({ q: venue.name.toUpperCase() })}`;

  await player.goto("/app");
  await link(player, "Search games, venues and sports").click();
  await expect(box).toBeFocused();
  await expect(link(player, "Swimming")).toBeVisible();

  // On a slow connection the first answer comes last, and changes nothing.
  let late = 0;
  await player.route("**/app/search?q=nothing-has*", async (route) => {
    await new Promise((done) => setTimeout(done, 2000));
    await route.continue().catch(() => {});
    late++;
  });
  await box.pressSequentially("nothing-has-this-name");
  await player.waitForRequest(/app\/search\?q=nothing-has/);
  await box.fill(venue.name.toUpperCase());
  await expect(games).toHaveCount(5);
  await expect.poll(() => late).toBeGreaterThan(0);
  await player.waitForTimeout(500);
  await expect(games).toHaveCount(5);
  await expect(box).toHaveValue(venue.name.toUpperCase());
  await expect(player).toHaveURL(found);
  await player.unrouteAll({ behavior: "ignoreErrors" });

  await link(player, "Show more games").click();
  await expect(games).toHaveCount(7);
  await expect(link(player, "Show more games")).toHaveCount(0);
  const titles = await games.evaluateAll((all) => all.map((a) => a.textContent));
  expect(new Set(titles).size).toBe(7);

  // Back from a game and from the venue: the same results, the added ones included.
  await games.last().click();
  await expect(player).toHaveURL(/\/app\/games\//);
  await player.reload();
  await expect(link(player, "Back")).toHaveAttribute("href", `${found}&games=10`);
  await link(player, "Back").click();
  await expect(player).toHaveURL(`${found}&games=10`);
  await expect(box).toHaveValue(venue.name.toUpperCase());
  await expect(games).toHaveCount(7);
  await player.getByRole("region", { name: "Venues" }).getByRole("link").click();
  await expect(heading(player, venue.name)).toBeVisible();
  await link(player, "Back").click();
  await expect(games).toHaveCount(7);

  await box.fill("nothing-has-this-name");
  await expect(heading(player, "Nothing found")).toBeVisible();
  await expect(link(player, "Create game")).toBeVisible();
  await box.fill("swim");
  await link(player, "Swimming games").click();
  await expect(player).toHaveURL("/app/games?sport=swimming");
}

// "Back from setup leaves the account undecided" is in auth-backend.spec.ts.
test("each account stays on its own side", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    await owner.goto("/app");
    await expect(owner).toHaveURL(/\/venue$/);
    await expect(heading(owner, "Your venues")).toBeVisible();

    await owner.goto("/app/profile"); // a profile is a player's
    await expect(owner).toHaveURL(/\/venue$/);
    await expect(heading(owner, "Your venues")).toBeVisible();

    await player.goto("/app");
    await expect(heading(player, "No games yet")).toBeVisible();
    await player.goto("/venue");
    await expect(player).toHaveURL(/\/app$/);

    // A placeholder goes out before the account is known, so look at what is sent and not
    // only at where the browser ends up. The words are ones only the pages have.
    await expectNothingOf(owner, "/app", ["Hi, ", "No games yet"]);
    await expectNothingOf(owner, "/app/games/new", ["Name your game"]);
    await expectNothingOf(player, "/venue", ["No venues yet", "Add venue"]);
    await expectNothingOf(player, "/venue/listings/new", ["As players know it"]);
    // Signed out, with the one header that takes a request past the proxy.
    const anyone = await request.newContext({ baseURL });
    for (const path of ["/app", "/app/games/new", "/venue", "/venue/listings/new"]) {
      const res = await anyone.get(path, { headers: { "next-router-prefetch": "1" } });
      const sent = await res.text();
      expect(sent, path).toMatch(/\/signin/);
      expect(sent, path).not.toMatch(/Hi, |No games yet|Name your game|No venues yet|As players/);
    }
    await anyone.dispose();

    // The owner's taps answer at once too.
    await owner.waitForLoadState("networkidle");
    const release = await holdPages(owner);
    await link(owner, "Add venue").click();
    await expect(heading(owner, "Add venue")).toBeVisible();
    await expect(shapes(owner).first()).toBeVisible();
    await expect(owner.getByLabel("Name")).toHaveCount(0);
    release();
    await expect(owner.getByLabel("Name")).toBeVisible();
    await link(owner, "Back").click();
    await expect(heading(owner, "Your venues")).toBeVisible();

    // Signing in again leads each venue account to its own side.
    const { user } = await api<{ user: { email: string } }>(owner, "GET", "/api/v1/me");
    await button(owner, "Account").click();
    await button(owner, /sign out/i).click();
    await expect(owner).toHaveURL(/\/welcome$/);
    await owner.goto("/signin");
    await owner.getByLabel("Email").fill(user.email);
    await owner.getByLabel("Password", { exact: true }).fill("password1");
    await button(owner, /log in/i).click();
    await expect(owner).toHaveURL(/\/venue$/);
    await cleanUpLater(owner.context());
  });
});

// What the server sends to a full load and to a tap has none of these words.
async function expectNothingOf(page: Page, path: string, words: string[]) {
  const sent = await page.evaluate(async (url) => {
    const load = async (headers: HeadersInit) => (await fetch(url, { headers })).text();
    return [await load({}), await load({ rsc: "1" })];
  }, path);
  for (const body of sent) {
    expect(body, path).toContain("NEXT_REDIRECT");
    for (const word of words) expect(body, path).not.toContain(word);
  }
}

// The longest a name, address and business name can be, with nowhere to break. Real words
// at the front, so a search finds the venue.
const long = (name: string) => ({
  name: `${name} ${"Unbreakable".repeat(8)}`.slice(0, 80),
  address: "12ShoreStreet".repeat(13).slice(0, 160),
});

// Every screen in both themes at phone width: no serious axe violation, nothing too wide.
async function inBothThemes(
  pages: Page[],
  walk: (check: Check, placeholders: Placeholders) => Promise<void>,
) {
  for (const page of pages) await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ["light", "dark"] as const) {
    for (const page of pages) await setTheme(page, theme);
    const audit = async (page: Page, screen: string) => {
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expectAccessible(page, `${theme} ${screen}`);
      expect.soft(await overflowing(page), `${theme} ${screen}`).toEqual([]);
    };
    await walk(
      async (page, screen, ready) => {
        await arrived(page);
        await expect(ready).toBeVisible();
        await audit(page, screen);
      },
      async (page, ...paths) => {
        for (const path of paths) {
          await openPlaceholder(page, path);
          await audit(page, `placeholder of ${path}`);
        }
      },
    );
  }
}
// The screens are the same on every deployment, and a hosted Supabase project takes 30
// sign-ups in five minutes: the whole suite comes close to that.
const AUDITED_IN_CI = "screens are audited before they are deployed";

// `ready` is something only the loaded screen has.
type Check = (page: Page, screen: string, ready: Locator) => Promise<void>;
type Placeholders = (page: Page, ...paths: string[]) => Promise<void>;

test("every owner screen passes axe in light and dark, and fits 390px with long words", async ({
  browser,
  baseURL,
}) => {
  test.skip(!!process.env.PLAYWRIGHT_BASE_URL, AUDITED_IN_CI);
  test.slow();
  await withUsers(browser, baseURL, 3, async (owner, newcomer, undecided) => {
    await setUpVenue(owner, "Unbreakable".repeat(8).slice(0, 80));
    await setUpVenue(newcomer);
    const venue = await listVenue(owner, long(venueName()));
    const edit = `/venue/listings/${venue.id}/edit`;

    await inBothThemes([owner, newcomer, undecided], async (check, placeholders) => {
      await placeholders(undecided, "/venue/setup");
      await placeholders(owner, "/venue", "/venue/listings/new", edit);

      await undecided.goto("/venue/setup");
      await check(undecided, "setup", button(undecided, "Continue"));
      await button(undecided, "Continue").click();
      await check(undecided, "setup errors", undecided.getByText("Enter your business name"));

      await newcomer.goto("/venue");
      await check(newcomer, "first visit", heading(newcomer, "No venues yet"));

      await owner.goto("/venue");
      await check(owner, "dashboard", heading(owner, "1 of 10 venues"));
      await button(owner, "Account").click();
      await check(owner, "account sheet", button(owner, /sign out/i));

      await owner.goto("/venue/listings/new");
      await check(owner, "new listing", button(owner, "Publish venue"));
      await owner.getByLabel("Price in manat").fill("20000");
      await button(owner, "Publish venue").click();
      await check(owner, "new listing errors", owner.getByText("Name your venue"));

      await owner.goto(edit);
      await check(owner, "edit listing", button(owner, "Save changes"));
      await owner.getByLabel("Price in manat").fill("90");
      await button(owner, "Preview").click();
      await check(owner, "preview with changes", button(owner, "Save changes"));
      await button(owner, "Edit").click();
      await button(owner, "Remove venue").click();
      const keep = dialog(owner).getByRole("button", { name: "Keep venue" });
      await check(owner, "remove sheet", keep);

      await owner.goto(`${edit}?view=preview`);
      await check(owner, "preview", button(owner, "Edit"));

      await newcomer.goto(edit); // someone else's
      await check(newcomer, "not available", heading(newcomer, "This venue is not available"));
    });
  });
});

test("every player venue screen passes axe in light and dark, and fits 390px with long words", async ({
  browser,
  baseURL,
}) => {
  test.skip(!!process.env.PLAYWRIGHT_BASE_URL, AUDITED_IN_CI);
  test.slow();
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    const name = venueName();
    const amenities = ["parking", "changing_rooms", "gear_rental"];
    const venue = await listVenue(owner, { ...long(name), amenities });
    const empty = await listVenue(owner);
    const game = await createGame(player, { venueId: venue.id });

    await inBothThemes([player], async (check, placeholders) => {
      await placeholders(
        player,
        "/app",
        "/app/search?q=court",
        "/app/games",
        "/app/games/new",
        game.url,
        `${game.url}/requests`,
        "/app/my-games",
        "/app/venues",
        venue.url,
        "/app/profile",
      );

      await player.goto(`/app/venues?q=${encodeURIComponent(name)}`);
      await check(player, "tab", card(player, venue.name));
      await button(player, /^City:/).click();
      await check(player, "city sheet", dialog(player).getByRole("link", { name: "All cities" }));
      const narrowed = new URLSearchParams({
        q: name,
        unit: "hour",
        maxPrice: "80",
        sort: "price",
      });
      await player.goto(`/app/venues?${narrowed}`);
      await check(player, "tab with filters on", card(player, venue.name));
      await button(player, "Filters, 1 on").click();
      const show = dialog(player).getByRole("button", { name: "Show 1 venue" });
      await check(player, "filter sheet", show);
      await dialog(player).getByRole("button", { name: "Per hour" }).click(); // turns it off
      await check(player, "filter sheet without a price", show);
      await player.goto("/app/venues?q=nothing-has-this-name");
      await check(player, "no match", heading(player, /no venues/i));

      await player.goto("/app/search");
      await check(player, "search", link(player, "Gym / Fitness"));
      await player.goto(`/app/search?q=${encodeURIComponent(name)}`);
      await check(player, "search results", link(player, game.title));
      await player.goto("/app/search?q=padel");
      await check(player, "search, a sport", link(player, "Padel games"));
      await player.goto(`/app/search?q=${"nothing-has-this-name".repeat(3)}`);
      await check(player, "search, nothing found", heading(player, "Nothing found"));

      await player.goto(venue.url);
      await check(player, "venue page", link(player, game.title));
      await player.goto(empty.url);
      await check(player, "venue page, no games", player.getByText("No open games here yet"));

      await player.goto("/app/games/new");
      await button(player, "Football").click();
      await button(player, /add a location/i).click();
      await check(player, "location", heading(player, "Football venues"));
      await dialog(player).getByRole("textbox").fill(name);
      const found = dialog(player).getByRole("button", { name: venue.name });
      await expect(dialog(player).getByRole("button", { name: /^Use "/ })).toBeVisible();
      await check(player, "location search", found);
      await found.click();
      await check(player, "create game at a venue", button(player, "Remove location"));

      await player.goto(game.url);
      await check(player, "game at a venue", link(player, venue.name));
    });
  });
});

// The browser of this spec has no WebGL (playwright.config.ts); maps.spec.ts has it.
test("a browser that can't draw maps gets the list instead", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (owner, player) => {
    await setUpVenue(owner);
    const name = venueName();
    const point = { lat: 40.3776, lng: 49.854 };
    const { url } = await listVenue(owner, { name, point });
    await showMaps(player, "free"); // Google's would do
    const errors: string[] = [];
    player.on("pageerror", (e) => errors.push(e.message));
    await player.goto(`/app/venues?${new URLSearchParams({ q: name, view: "map" })}`);
    const notice = player.locator(".mp-notice");
    await expect(notice.getByText("No map here")).toBeVisible();
    await expectAccessible(player, "/app/venues, no map");
    await notice.getByRole("link", { name: "Show list" }).click();
    await expect(player).not.toHaveURL(/view=map/);
    await card(player, name).click();
    await expect(player).toHaveURL(url);
    // the way there needs no map
    await button(player, "Directions").click();
    await expect(link(player, "Google Maps")).toBeVisible();
    expect(errors).toEqual([]);
  });
});
