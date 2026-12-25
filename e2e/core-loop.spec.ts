// e2e/core-loop.spec.ts
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  actOn,
  arrived,
  cleanUp,
  createGame,
  dayInBaku,
  expectColors,
  expectStatus,
  holdPages,
  namePlace,
  overflowing,
  requestSpot,
  shapes,
  tokenColor,
  tomorrowInBaku,
  setTheme,
  acceptPlace,
  withUsers,
} from "./helpers/booking";
import { expectAccessible } from "./helpers/axe";

test.afterEach(cleanUp);

// The action area on game detail is a group named by what it says.
const status = (page: Page, text: RegExp) => page.getByRole("group", { name: text });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
// A number on Profile, by the word it stands under. Visible: while the page streams in, its
// placeholder has the same words.
const stat = (page: Page, term: string) =>
  page
    .locator("dl > div")
    .filter({ has: page.getByText(term, { exact: true }), visible: true })
    .locator("dd");
// By role: "Capacity" has the word in it too.
const cityField = (page: Page) => page.getByRole("combobox", { name: /^City/ });
const inDialog = (page: Page, name: string | RegExp) =>
  page.getByRole("dialog").getByRole("button", { name });

test("organizer creates, player requests, organizer approves, player is confirmed", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // it waits for a game to start
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const run = Date.now();
    const title = `Core loop ${run}`;

    // For Profile, at the end: a game the player is confirmed in before it starts. Made first,
    // so that a slow server has time for the request and the approval, and the rest of the test
    // runs while the start comes closer.
    const startsAt = Date.now() + 20_000;
    const played = await createGame(organizer, {
      title: `Played ${run}`,
      startsAt: new Date(startsAt).toISOString(),
    });
    await actOn(organizer, await requestSpot(player, played.id), "approve");

    // Organizer creates a game at a typed place, with its city.
    await organizer.goto("/app/games/new");
    await organizer.getByRole("button", { name: "Football" }).click();
    await organizer.getByLabel("Title").fill(title);
    await organizer.getByLabel("Date").fill(tomorrowInBaku());
    await organizer.getByLabel("Start time").fill("19:30");
    await namePlace(organizer, "School yard");
    await cityField(organizer).selectOption({ label: "Ganja" });
    await acceptPlace(organizer);
    await organizer.getByRole("button", { name: /create game/i }).click();
    await expect(organizer).toHaveURL(/\/app\/games\/[0-9a-f-]{36}$/);
    await expect(organizer.getByRole("heading", { name: title })).toBeVisible();
    const gameUrl = organizer.url();
    await expect(organizer.getByText("Ganja", { exact: true })).toBeVisible();

    // The next form starts with that city.
    await organizer.goto("/app/games/new");
    await namePlace(organizer, "Another yard");
    await expect(cityField(organizer)).toHaveValue("ganja");

    // Player finds it by its city, not under another, and requests a spot.
    const tomorrow = `day=${tomorrowInBaku()}`;
    await player.goto(`/app/games?${tomorrow}`);
    const pickCity = async (from: string, to: string) => {
      await button(player, `City: ${from}`).click();
      await player.getByRole("dialog").getByRole("link", { name: to }).click();
      await expect(button(player, `City: ${to}`)).toBeVisible();
      await expect(player.locator('[aria-busy="false"]')).toBeVisible();
    };
    await pickCity("All cities", "Baku");
    await expect(player.getByRole("link", { name: title })).toHaveCount(0);
    await pickCity("Baku", "Ganja");
    await player.getByRole("link", { name: title }).click();
    await expect(player).toHaveURL(gameUrl);
    await player.getByRole("button", { name: /request spot/i }).click();
    await player.getByRole("button", { name: /skip for now/i }).click();
    await player.getByLabel(/^Note for /).fill("I play in goal");
    await player.getByRole("button", { name: /send request/i }).click();
    await expectStatus(player, /pending/i);

    // Organizer approves it.
    await organizer.goto(`${gameUrl}/requests`);
    await expect(organizer.getByText("I play in goal")).toBeVisible();
    await organizer
      .getByRole("button", { name: /approve/i })
      .first()
      .click();
    // /approv/ also matches the in flight "Approving", so this waits for the row to go
    await expect(organizer.getByRole("button", { name: /approv/i })).toHaveCount(0);

    // Player sees Confirmed.
    await player.reload();
    await expectStatus(player, /confirmed/i);

    // Both find it again under My games.
    const listed = { name: title };
    await player.goto("/app/my-games?role=playing");
    await expect(player.getByRole("link", listed)).toContainText("Confirmed");
    await organizer.goto("/app/my-games?role=hosting");
    await expect(organizer.getByRole("link", listed)).toContainText("Hosting");

    // Once a game has started, Profile counts it and leads to it.
    await player.goto("/app");
    await player.getByRole("link", { name: "Profile" }).click();
    await expect(player.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(async () => {
      await player.reload();
      await expect(stat(player, "Played")).toHaveText("1", { timeout: 2_000 });
    }).toPass({ timeout: Math.max(0, startsAt - Date.now()) + 15_000 });
    await expect(stat(player, "Hosted")).toHaveText("0");
    await expect(stat(player, "Most played")).toContainText("Football");
    await organizer.goto("/app/profile");
    await expect(stat(organizer, "Played")).toHaveText("1"); // not tomorrow's game
    await expect(stat(organizer, "Hosted")).toHaveText("1");

    await player.getByRole("link", { name: "Past games" }).click();
    await expect(player.getByRole("link", { name: played.title })).toContainText("Confirmed");

    // Back leads to where My games was opened from: Profile here, and then Home.
    const back = player.getByRole("link", { name: "Back" });
    await player.getByRole("link", { name: "Hosting" }).click();
    await expect(player).toHaveURL(/role=hosting/);
    await back.click();
    await expect(player).toHaveURL(/\/app\/profile$/);
    await player.getByRole("link", { name: "Past games" }).click();
    await player.getByRole("link", { name: played.title }).click();
    await expect(player.getByRole("heading", { name: played.title })).toBeVisible();
    await player.goto("/app");
    await player.getByRole("link", { name: "See all: Playing" }).click();
    await expect(player.getByRole("heading", { name: "My games" })).toBeVisible();
    await back.click();
    await expect(player).toHaveURL(/\/app$/);

    // The organizer plays it again: one tap copies it to next week, and Back undoes the tap.
    const past = "/app/my-games?role=hosting&when=past";
    await organizer.setViewportSize({ width: 390, height: 844 });
    await organizer.goto(past);
    const again = organizer.getByRole("link", { name: /^Play again/ });
    await expect(again).toHaveCount(1); // tomorrow's game is not past
    await arrived(organizer);
    await expectAccessible(organizer, "past hosted games");
    await again.click();
    await expect(organizer.getByLabel("Title")).toHaveValue(played.title);
    const nextWeek = new Date(startsAt + (7 * 24 + 4) * 3_600_000).toISOString();
    await expect(organizer.getByLabel("Date")).toHaveValue(nextWeek.slice(0, 10));
    await expect(organizer.getByLabel("Start time")).toHaveValue(nextWeek.slice(11, 16));
    await arrived(organizer);
    await expectAccessible(organizer, "Create game, copied");
    expect(await overflowing(organizer)).toEqual([]);
    await organizer.getByRole("link", { name: "Back" }).click();
    await expect(organizer).toHaveURL(new RegExp(`${past.replace("?", "\\?")}$`));
    await again.click();
    await organizer.getByRole("button", { name: /create game/i }).click();
    await expect(organizer).toHaveURL(/\/app\/games\/[0-9a-f-]{36}$/);
    expect(organizer.url()).not.toContain(played.id);
    await expect(organizer.getByRole("heading", { name: played.title })).toBeVisible();
  });
});

test("a create whose answer is lost does not create a second game on retry", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    const title = `Lost answer ${Date.now()}`;
    await page.goto("/app/games/new");
    await page.getByRole("button", { name: "Football" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Date").fill(tomorrowInBaku());
    await page.getByLabel("Start time").fill("19:30");

    // The server commits, then the browser never hears back.
    let committed = 0;
    await page.route(
      "**/api/v1/games",
      async (route) => {
        committed = (await route.fetch()).status();
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: /create game/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: "could not confirm" })).toBeVisible();
    expect(committed).toBe(201);

    await page.getByRole("button", { name: /create game/i }).click();
    await expect(page).toHaveURL(/\/app\/games\/[0-9a-f-]{36}$/);
    await expect(page.getByText("This game was already created")).toBeVisible();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    // fetch in the page: page.request does not send the Secure session cookie over http
    const { items } = await page.evaluate(async () => {
      const res = await fetch("/api/v1/me/games?role=hosting&when=upcoming");
      return (await res.json()) as { items: { id: string }[] };
    });
    expect(items.map((g) => g.id)).toEqual([page.url().split("/").pop()]);
  });
});

test("a declined player is told, and cannot ask again", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const game = await createGame(organizer);
    await requestSpot(player, game.id);

    await organizer.goto(`${game.url}/requests`);
    await button(organizer, /^Decline /).click();
    await expect(organizer.getByRole("heading", { name: "Pending requests (0)" })).toBeFocused();

    await player.goto(game.url);
    await expect(status(player, /declined your request/)).toBeVisible();
    await expect(button(player, "Request spot")).toHaveCount(0);
  });
});

test("a player can cancel a request, set a level on Profile and ask again", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const game = await createGame(organizer);
    await requestSpot(player, game.id);

    await player.goto(game.url);
    await button(player, "Cancel request").click();
    await inDialog(player, "Cancel request").click();
    await expect(status(player, /You cancelled your request\./)).toBeFocused();

    await player.goto("/app/profile");
    await button(player, /^Football.*Not set/).click();
    await player.getByRole("dialog").getByText("Amateur", { exact: true }).click();
    await inDialog(player, "Save").click();
    await expect(button(player, /^Football.*Amateur/)).toBeVisible();
    await player.reload();
    await expect(button(player, /^Football.*Amateur/)).toBeVisible();

    // so the request doesn't ask for it
    await player.goto(game.url);
    await button(player, "Request spot").click();
    await expect(player.getByRole("dialog")).toContainText("Your level: Amateur");
    await button(player, "Send request").click();
    await expect(status(player, /Waiting for/)).toBeFocused();
    await expect(status(player, /Pending/)).toBeVisible();
  });
});

test("a removed player is told, and cannot ask again", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const game = await createGame(organizer);
    await actOn(organizer, await requestSpot(player, game.id), "approve");

    await organizer.goto(`${game.url}/requests`);
    await button(organizer, /^Remove /).click();
    await inDialog(organizer, "Remove player").click();
    await expect(organizer.getByRole("heading", { name: "Confirmed (1)" })).toBeFocused();

    await player.goto(game.url);
    await expect(status(player, /removed you from this game/)).toBeVisible();
    await expect(button(player, "Request spot")).toHaveCount(0);
  });
});

test("a full game has a waitlist, and the organizer gives out a freed spot", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 3, async (organizer, player, third) => {
    const game = await createGame(organizer, { capacity: 2 });
    await actOn(organizer, await requestSpot(player, game.id), "approve");

    await third.setViewportSize({ width: 390, height: 844 });
    await third.goto(game.url);
    await expect(status(third, /This game is full/)).toBeVisible();
    // The dark bridge rules in globals.css that axe cannot see: it skips disabled
    // controls, and the unbridged badges stay readable while looking wrong.
    await setTheme(third, "dark");
    await third.reload();
    await arrived(third);
    await expectColors(
      third.getByText("Full", { exact: true }).first(),
      "--bg-track",
      "--fg-primary",
    );
    await button(third, "Join waitlist").click();
    await expectColors(inDialog(third, "Continue"), "--bg-track", "--fg-caption");
    await inDialog(third, "Skip for now").click();
    await inDialog(third, "Join waitlist").click();
    await expect(status(third, /Number 1 of 1/)).toBeFocused();
    await arrived(third);
    await expectAccessible(third, "game detail, on the waitlist");
    expect(await overflowing(third)).toEqual([]);

    await setTheme(organizer, "dark");
    await organizer.setViewportSize({ width: 390, height: 844 });
    await organizer.goto(game.url);
    await arrived(organizer);
    await expectColors(
      organizer.getByText("Hosting", { exact: true }),
      "--fg-primary",
      "--bg-page",
    );
    await organizer.getByRole("link", { name: /^Waitlist/ }).click();
    await expect(organizer.getByRole("heading", { name: "Waitlist (1)" })).toBeVisible();
    await expect(button(organizer, /^Approve /)).toBeDisabled();
    await arrived(organizer);
    await expectAccessible(organizer, "Manage requests, full");
    expect(await overflowing(organizer)).toEqual([]);

    // A confirmed player leaves. Nobody moves up until the organizer says so.
    await player.goto(game.url);
    await button(player, "Leave game").click();
    await inDialog(player, "Leave game").click();
    await expect(status(player, /You cancelled your request\./)).toBeFocused();
    await third.reload();
    await expect(status(third, /Waiting for/)).toBeVisible();
    await organizer.reload();
    await button(organizer, /^Approve /).click();
    await expect(organizer.getByRole("heading", { name: "Confirmed (2)" })).toBeVisible();
    await third.reload();
    await expect(status(third, /You're in/)).toBeVisible();
    await player.reload();
    await expect(button(player, "Join waitlist")).toBeVisible();
  });
});

test("an organizer moves a game: players keep their spots and see what changed", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const game = await createGame(organizer, { capacity: 4, locationText: "Sahil Park" });
    await actOn(organizer, await requestSpot(player, game.id), "approve");

    await organizer.setViewportSize({ width: 390, height: 844 });
    await organizer.goto(game.url);
    await organizer.getByRole("link", { name: "Edit game" }).click();
    await expect(organizer.getByRole("heading", { name: "Edit game" })).toBeVisible();
    await expect(organizer.getByLabel("Title")).toHaveValue(game.title);
    await arrived(organizer);
    await expectAccessible(organizer, "Edit game");
    expect(await overflowing(organizer)).toEqual([]);

    // no fewer spots than the two who are in
    const fewer = button(organizer, "Decrease Capacity");
    await fewer.click();
    await fewer.click();
    await expect(fewer).toBeDisabled();
    await organizer.getByLabel("Date").fill(dayInBaku(2));
    await organizer.getByLabel("Start time").fill("20:15");
    await expect(organizer.getByText("1 player sees what changed.")).toBeVisible();
    await button(organizer, "Save changes").click();
    await expect(organizer).toHaveURL(game.url);
    await expect(organizer.getByText(/^20:15/)).toBeVisible();

    await player.setViewportSize({ width: 390, height: 844 });
    await player.goto("/app");
    await expect(player.getByRole("link", { name: game.title }).first()).toContainText("Changed");
    await player.goto(game.url);
    await expect(player.getByRole("heading", { name: "The time changed" })).toBeVisible();
    await expect(player.getByText(/^It was .* 19:30/)).toBeVisible();
    await expect(status(player, /You're in/)).toBeVisible();
    await arrived(player);
    await expectAccessible(player, "game detail, changed");
    expect(await overflowing(player)).toEqual([]);

    await organizer.goto(`${game.url}/requests`);
    await expect(organizer.getByText("Hasn't seen the change")).toBeVisible();
    await button(player, "Got it").click();
    await expect(button(player, "Got it")).toHaveCount(0);
    await expect(status(player, /You're in/)).toBeVisible();
    await organizer.reload();
    await expect(organizer.getByRole("heading", { name: "Confirmed (2)" })).toBeVisible();
    await expect(organizer.getByText("Hasn't seen the change")).toHaveCount(0);

    // an edit is the organizer's alone
    await player.goto(`${game.url}/edit`);
    await expect(player.getByText("This game is not available")).toBeVisible();
  });
});

test("a cancelled game says so to its players", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const game = await createGame(organizer);
    await requestSpot(player, game.id);

    await organizer.goto(game.url);
    await button(organizer, "Cancel game").click();
    await inDialog(organizer, "Cancel game").click();
    await expect(status(organizer, /You cancelled this game/)).toBeFocused();

    await player.goto(game.url);
    await expect(status(player, /This game was cancelled/)).toBeVisible();
    await expect(button(player, "Request spot")).toHaveCount(0);
  });
});

test("Home shows a new game and a new name without a reload", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    const title = `Back home ${Date.now()}`;
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: "No games yet" })).toBeVisible();

    // On a slow connection a tap shows the shape of the form at once, without motion for
    // someone who asked for none, and nothing moves when the form takes its place.
    await page.waitForLoadState("networkidle");
    let release = await holdPages(page);
    await page.getByRole("link", { name: "Create game" }).click();
    await expect(page.getByRole("heading", { name: "Create game" })).toBeVisible();
    await expect(shapes(page).first()).toBeVisible();
    await expect(button(page, "Football")).toHaveCount(0);
    const sheen = () =>
      shapes(page)
        .first()
        .evaluate((el) => getComputedStyle(el, "::after").animationName);
    expect(await sheen()).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await sheen()).not.toBe("none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    // down to Location
    const place = () => page.locator(".v1-label", { hasText: /^Location/ }).boundingBox();
    const before = await place();
    release();
    await expect(button(page, "Football")).toBeVisible();
    await expect(shapes(page)).toHaveCount(0);
    expect((await place())!.y).toBeCloseTo(before!.y, 0);

    await page.getByRole("button", { name: "Football" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Date").fill(tomorrowInBaku());
    await page.getByLabel("Start time").fill("19:30");
    await page.getByRole("button", { name: /create game/i }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Your next game" })).toBeVisible();
    await expect(page.getByRole("link", { name: title }).first()).toBeVisible();

    // A new name, which the network loses twice on the way.
    const alert = page.getByRole("dialog").getByRole("alert");
    const kept = async () => {
      await expect(alert).toContainText("could not confirm");
      await expect(page.getByLabel("Name")).toHaveValue("Nigar Quliyeva");
      await expect(page.getByLabel("City")).toHaveValue("ganja");
    };
    await expect(page.getByRole("heading", { name: "Hi, E2E" })).toBeVisible();
    await page.getByRole("link", { name: "Profile" }).click();
    await button(page, "Edit your details").click();
    await page.getByLabel("Name").fill("Nigar Quliyeva");
    await page.getByLabel("City").selectOption("Ganja");
    await page.context().setOffline(true);
    await inDialog(page, "Save").click();
    await kept();
    await page.context().setOffline(false);
    await page.route(
      "**/api/v1/me/profile",
      async (route) => {
        await route.fetch(); // saved, but the browser never hears it
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    await inDialog(page, "Save").click();
    await expect(inDialog(page, "Save")).toBeEnabled();
    await kept();
    await inDialog(page, "Save").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Nigar Quliyeva")).toBeVisible();
    await expect(page.getByText("Ganja")).toBeVisible();

    await page.goBack(); // to the Home the browser already had
    await expect(page.getByRole("heading", { name: "Hi, Nigar" })).toBeVisible();
    await page.getByRole("link", { name: title }).first().click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("Nigar Quliyeva").first()).toBeVisible();
    await expect(page.getByText("E2E Tester")).toHaveCount(0);

    // Create game starts with the saved city: no game of theirs has one.
    await page.goto("/app/games/new");
    await namePlace(page, "School yard");
    await expect(cityField(page)).toHaveValue("ganja");

    // and the city can be taken away again
    await page.goto("/app/profile");
    await button(page, "Edit your details").click();
    await page.getByLabel("City").selectOption("Not set");
    await inDialog(page, "Save").click();
    await expect(page.getByText("City not set")).toBeVisible();

    // A choice that stays on its screen has no placeholder: what was tapped answers itself.
    await page.goto("/app/my-games");
    await expect(page.getByRole("link", { name: title })).toBeVisible();
    release = await holdPages(page);
    const playing = page.getByRole("link", { name: "Playing" });
    await playing.click();
    await expect(playing).toHaveCSS("opacity", "0.6");
    release();
    await expect(playing).toHaveAttribute("aria-current", "page");
    await expect(playing).toHaveCSS("opacity", "1");
  });
});

test("no core loop screen scrolls sideways at 390px with long words", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // many screens
  const names = ["Organizer" + "o".repeat(40), "Player" + "p".repeat(40)];
  await withUsers(
    browser,
    baseURL,
    2,
    async (organizer, player) => {
      for (const page of [organizer, player]) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ reducedMotion: "reduce" });
      }
      const url = `https://www.google.com/maps/place/${"x".repeat(80)}`;
      const long = () => ({
        title: `W${Date.now()}${"w".repeat(60)}`,
        locationText: url.slice(0, 120),
        city: "nakhchivan",
        notes: `Meet here ${url}`,
        // soon, so it is on Home and on the first page of Games
        startsAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      });
      const asked = await createGame(organizer, long());
      const fresh = await createGame(organizer, long());
      await requestSpot(player, asked.id);

      const fits = async (page: Page, path: string, ready: Locator) => {
        await page.goto(path);
        await expect(ready).toBeVisible();
        expect.soft(await overflowing(page), path).toEqual([]);
      };
      const listed = (page: Page) => page.getByRole("link", { name: asked.title }).first();
      const heading = (page: Page, name: string) => page.getByRole("heading", { name });

      await fits(organizer, "/app", listed(organizer));
      await fits(organizer, "/app/games", listed(organizer));
      const noMatch = `/app/games?sport=gym&city=nakhchivan&day=${dayInBaku(13)}`;
      await fits(organizer, noMatch, heading(organizer, "No games match"));
      await button(organizer, "Filters").click();
      await expect(inDialog(organizer, "Show 0 games")).toBeVisible();
      expect.soft(await overflowing(organizer), "filter sheet").toEqual([]);
      await fits(organizer, "/app/games/new", button(organizer, "Create game"));
      await fits(organizer, asked.url, heading(organizer, asked.title));
      await fits(organizer, `${asked.url}/requests`, button(organizer, /^Approve /));
      await fits(organizer, "/app/my-games?role=hosting", listed(organizer));
      await fits(player, "/app/my-games?role=playing", listed(player));
      await fits(player, asked.url, button(player, "Cancel request"));

      await fits(player, "/app", listed(player));
      await fits(player, "/app/profile", button(player, "Sign out"));
      await button(player, "Edit your details").click();
      await expect(inDialog(player, "Save")).toBeVisible();
      expect.soft(await overflowing(player), "details sheet").toEqual([]);

      await fits(player, fresh.url, button(player, "Request spot"));
      await button(player, "Request spot").click();
      await expect(button(player, "Skip for now")).toBeVisible();
      expect.soft(await overflowing(player), "level sheet").toEqual([]);
      await button(player, "Skip for now").click();
      await expect(button(player, "Send request")).toBeVisible();
      expect.soft(await overflowing(player), "request sheet").toEqual([]);
    },
    names,
  );
});

test("every core loop screen passes axe in light and dark", async ({ browser, baseURL }) => {
  test.slow(); // thirty four audits
  // a deployment is slower. Either way it ends well before the game below starts, and
  // the cleanup cancels that game, so a retry never meets it
  if (process.env.PLAYWRIGHT_BASE_URL) test.setTimeout(240_000);
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    for (const page of [organizer, player]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    // Home with nothing of one's own yet, before the player requests anything
    for (const theme of ["light", "dark"] as const) {
      await setTheme(player, theme);
      await player.goto("/app");
      await expect(player.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(player.getByRole("heading", { name: "No games yet" })).toBeVisible();
      await expectAccessible(player, `${theme} empty /app`);

      await player.goto("/app/profile");
      await expect(player.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(player.getByRole("heading", { name: "Your levels" })).toBeVisible();
      await expect(button(player, "Sign out")).toBeVisible();
      await expectAccessible(player, `${theme} /app/profile`);
      await button(player, "Edit your details").click();
      await player.getByLabel("Name").fill("");
      await inDialog(player, "Save").click();
      await expect(player.getByText("Enter your name")).toBeVisible();
      await expectAccessible(player, `${theme} details sheet`);
      await inDialog(player, "Close").click();
      await button(player, /^Padel/).click();
      await expect(inDialog(player, "Save")).toBeVisible();
      await expectAccessible(player, `${theme} level sheet on Profile`);
    }

    // the player's request is pending. It starts in minutes, so it is among the two
    // "Open games soon" as well as under one's own games: Home links it twice
    const startsAt = new Date(Date.now() + 10 * 60_000).toISOString(); // beyond any timeout here
    const asked = await createGame(organizer, { startsAt });
    const fresh = await createGame(organizer); // still to be requested
    await requestSpot(player, asked.id);
    const listed = (page: Page) => page.getByRole("link", { name: asked.title }).first();
    const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name });

    for (const theme of ["light", "dark"] as const) {
      await setTheme(organizer, theme);
      await setTheme(player, theme);
      // goto, wait for something only the loaded screen has, audit
      const audit = async (page: Page, path: string, ready: Locator, name = path) => {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await arrived(page);
        await expect(ready).toBeVisible();
        await expectAccessible(page, `${theme} ${name}`);
      };

      await audit(organizer, "/app", listed(organizer));
      // A shared deployment can hold other games that start sooner.
      if (!process.env.PLAYWRIGHT_BASE_URL) {
        await expect(organizer.getByRole("link", { name: asked.title })).toHaveCount(2);
      }
      await audit(organizer, "/app/games", heading(organizer, /open game/i));
      const itsDay = new Date(Date.parse(startsAt) + 4 * 3_600_000).toISOString().slice(0, 10);
      await audit(organizer, `/app/games?day=${itsDay}`, listed(organizer), "Games on a day");
      const noMatch = `/app/games?sport=gym&city=nakhchivan&day=${dayInBaku(13)}`;
      // every day of it is faded
      await audit(organizer, noMatch, heading(organizer, "No games match"), "Games, no match");
      await expect(organizer.getByRole("link", { name: /, no games$/ }).first()).toBeVisible();
      const narrowed = `/app/games?day=${itsDay}&time=morning,afternoon,evening,night&spots=1`;
      await audit(organizer, narrowed, listed(organizer), "Games with filters on");
      await button(organizer, "Filters, 2 on").click();
      await inDialog(organizer, "Beginner").click();
      await expect(inDialog(organizer, /^Show \d/)).toBeVisible();
      await expectAccessible(organizer, `${theme} filter sheet`);
      await audit(organizer, "/app/games/new", button(organizer, "Create game"));
      await button(organizer, /add a location/i).click();
      await expect(organizer.getByRole("button", { name: "Put a pin on the map" })).toBeVisible();
      await expectAccessible(organizer, `${theme} Location`);
      await button(organizer, "Back").click();
      await namePlace(organizer, "School yard");
      await expectAccessible(organizer, `${theme} Check the place`);
      await acceptPlace(organizer);
      await expectAccessible(organizer, `${theme} Create game with a place`);
      await audit(organizer, asked.url, heading(organizer, asked.title), "organizer detail");
      await audit(organizer, "/app/my-games?role=hosting", listed(organizer));
      await audit(player, "/app/my-games?role=playing", listed(player));

      await audit(organizer, `${asked.url}/requests`, button(organizer, /^Approve /));
      if (theme === "dark") {
        await expectColors(button(organizer, /^Approve /), "--fg-primary", "--bg-page");
      }

      await audit(player, asked.url, button(player, "Cancel request"), "player detail");
      if (theme === "dark") {
        const ink = await tokenColor(player, "--fg-primary");
        await expect(button(player, "Cancel request")).toHaveCSS("color", ink);
      }
      await button(player, "Cancel request").click();
      await expect(inDialog(player, "Keep request")).toBeVisible();
      await expectAccessible(player, `${theme} confirm sheet`);

      // skipping saves no level, so both steps show again in the next theme
      await audit(player, fresh.url, button(player, "Request spot"), "player detail, no request");
      await button(player, "Request spot").click();
      await expect(button(player, "Skip for now")).toBeVisible();
      await expectAccessible(player, `${theme} level sheet`);
      await button(player, "Skip for now").click();
      await expect(button(player, "Send request")).toBeVisible();
      await expectAccessible(player, `${theme} request sheet`);
    }
  });
});
