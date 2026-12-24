// The chat of a game, with two people in it at once.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "./helpers/axe";
import {
  actOn,
  api,
  arrived,
  cleanUp,
  createGame,
  overflowing,
  requestSpot,
  setTheme,
  withUsers,
} from "./helpers/booking";

test.afterEach(cleanUp);

const log = (page: Page) => page.getByRole("log", { name: "Messages" });
const box = (page: Page) => page.getByRole("textbox", { name: "Message" });
const say = async (page: Page, text: string) => {
  await box(page).fill(text);
  await page.getByRole("button", { name: "Send" }).click();
};
const entry = (page: Page) => page.getByRole("link", { name: /^Game chat/ });
const options = (page: Page, name: string) =>
  page.getByRole("button", { name: `Options for a message from ${name}` });
const inSheet = (page: Page, sheet: string, name: string) =>
  page.getByRole("dialog", { name: sheet }).getByRole("button", { name, exact: true });
const send = (page: Page, gameId: string, body: string) =>
  api(page, "POST", `/api/v1/games/${gameId}/messages`, { body });

test("the organizer and a confirmed player talk, live", async ({ browser, baseURL }) => {
  await withUsers(
    browser,
    baseURL,
    3,
    async (organizer, player, stranger) => {
      const game = await createGame(organizer);
      const spot = await requestSpot(player, game.id);

      // Not before the spot is confirmed, and never for someone else.
      await player.goto(`${game.url}/chat`);
      await expect(player).toHaveURL(game.url);
      await expect(player.getByRole("heading", { name: game.title })).toBeVisible();
      await expect(entry(player)).toHaveCount(0);
      await actOn(organizer, spot, "approve");
      await stranger.goto(`${game.url}/chat`);
      await expect(stranger).toHaveURL(game.url);
      await expect(entry(stranger)).toHaveCount(0);

      await organizer.goto(game.url);
      await entry(organizer).click();
      await expect(organizer.getByRole("heading", { name: "No messages yet" })).toBeVisible();
      await box(organizer).fill("Bring a white shirt");
      // it shows before the server has it, and the player's page below needs the server to
      const stored = organizer.waitForResponse(
        (r) => r.request().method() === "POST" && r.url().endsWith("/messages"),
      );
      await box(organizer).press("Enter");
      await expect(log(organizer)).toContainText("Bring a white shirt");
      await expect(box(organizer)).toHaveValue("");
      expect((await stored).ok()).toBe(true);

      // The game says there is something new, until it is read.
      await player.goto(game.url);
      await expect(entry(player)).toContainText("1 new message");
      await entry(player).click();
      await expect(log(player)).toContainText("Bring a white shirt");
      await expect(log(player)).toContainText("Orxan");

      // Both have it open now: what one writes, the other sees without a reload.
      await say(player, "Will do");
      await expect(log(organizer)).toContainText("Will do");
      await expect(log(organizer)).toContainText("Leyla");
      await player.goBack();
      await expect(entry(player)).toContainText("For the organizer and confirmed players");
      await entry(player).click();
      await expect(log(player)).toContainText("Will do");

      // The organizer takes a message down, and it goes for both.
      await options(organizer, "Leyla").click();
      await inSheet(organizer, "Leyla", "Remove message").click();
      await inSheet(organizer, "Remove this message?", "Remove message").click();
      await expect(log(organizer)).not.toContainText("Will do");
      await expect(log(player)).toContainText("Removed by the organizer");
      await expect(log(player)).not.toContainText("Will do");

      // A player can't do that to someone else's message, but can report it.
      await options(player, "Orxan").click();
      await expect(inSheet(player, "Orxan", "Remove message")).toHaveCount(0);
      await inSheet(player, "Orxan", "Report message").click();
      await player.getByText("Rude or threatening").click(); // the radio itself is drawn over
      const reported = player.waitForResponse("**/api/v1/reports");
      await player.getByRole("button", { name: "Send report" }).click();
      expect((await reported).status()).toBe(201);
      await expect(player.getByText("Report sent")).toBeVisible();
      await expect(log(player)).toContainText("Bring a white shirt");

      // Whoever is removed from the game is out of the chat at once.
      await api(organizer, "PATCH", `/api/v1/participations/${spot}`, { action: "remove" });
      await expect(player).toHaveURL(game.url);
      await expect(player.getByText(/removed you from this game/)).toBeVisible();
    },
    ["Orxan", "Leyla", "Nigar"],
  );
});

test("blocking someone hides what they write, only for the one who blocked", async ({
  browser,
  baseURL,
}) => {
  await withUsers(
    browser,
    baseURL,
    3,
    async (organizer, player, other) => {
      const game = await createGame(organizer);
      for (const page of [player, other]) {
        await actOn(organizer, await requestSpot(page, game.id), "approve");
      }
      await send(other, game.id, "Something rude");
      await send(organizer, game.id, "Be nice");
      for (const page of [organizer, player]) await page.goto(`${game.url}/chat`);
      await options(player, "Tural").click();
      await inSheet(player, "Tural", "Block").click();
      await inSheet(player, "Block Tural?", "Block").click();
      await expect(player.getByText("Tural is blocked")).toBeVisible();
      await expect(log(player)).not.toContainText("Something rude");
      await send(other, game.id, "Rude again");
      await send(organizer, game.id, "Last warning");
      await expect(log(player)).toContainText("Last warning");
      await player.reload();
      await expect(log(player)).toContainText("Be nice");
      await expect(log(player)).not.toContainText(/rude/i);
      await expect(log(organizer)).toContainText("Rude again");
    },
    ["Orxan", "Leyla", "Tural"],
  );
});

test("a message written offline is sent once, after a second try", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 1, async (page) => {
    const game = await createGame(page);
    await page.goto(`${game.url}/chat`);
    await arrived(page);
    const again = page.getByRole("button", { name: "Try again" });

    await page.context().setOffline(true);
    await say(page, "On my way");
    await expect(page.getByRole("alert").filter({ hasText: "Not sent." })).toBeVisible();
    await page.context().setOffline(false);

    // This time it arrives, but the answer gets lost.
    let status = 0;
    await page.route(
      "**/messages",
      async (route) => {
        status = (await route.fetch()).status();
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    await again.click();
    await expect.poll(() => status).toBe(201);
    // the open chat finds it by itself
    await expect(again).toHaveCount(0);
    await expect(log(page).getByText("On my way")).toHaveCount(1);
    await page.reload();
    await expect(log(page).getByText("On my way")).toHaveCount(1);
  });
});

test("a long chat opens at its end and leaves a reader in peace", async ({ browser, baseURL }) => {
  test.slow(); // sixty messages, no faster than people may write them
  await withUsers(browser, baseURL, 7, async (organizer, ...players) => {
    const game = await createGame(organizer, { capacity: 10 });
    for (const player of players) {
      await actOn(organizer, await requestSpot(player, game.id), "approve");
    }
    // Nine from each of the six. The first nine and the last must be in order; the rest only
    // fill the chat, so the others write them at the same time.
    const number = (n: number) =>
      send(players[Math.ceil(n / 9) - 1], game.id, `Message number ${n}`);
    for (let n = 1; n <= 9; n += 1) await number(n);
    await Promise.all(
      [10, 19, 28, 37, 46].map(async (first) => {
        for (let n = first; n < Math.min(first + 9, 54); n += 1) await number(n);
      }),
    );
    await number(54);
    await organizer.setViewportSize({ width: 390, height: 844 });
    await organizer.goto(`${game.url}/chat`);
    const message = (i: number) => log(organizer).getByText(`Message number ${i}`, { exact: true });
    await expect(message(54)).toBeInViewport();
    await expect(message(4)).toHaveCount(0);

    // Older messages come above, and nothing on screen moves.
    await log(organizer).evaluate((el) => el.scrollTo(0, -el.scrollHeight));
    await expect(message(5)).toBeInViewport();
    const place = async (i: number) => (await message(i).boundingBox())!.y;
    const before = await place(8);
    await organizer.getByRole("button", { name: "Show older messages" }).click();
    await expect(message(1)).toHaveCount(1);
    await expect(organizer.getByRole("button", { name: "Show older messages" })).toHaveCount(0);
    expect(Math.abs((await place(8)) - before)).toBeLessThan(60); // the button itself is gone

    // Nor when a new one arrives, which only says so.
    const reading = await place(8);
    await send(players[0], game.id, "Brand new");
    const jump = organizer.getByRole("button", { name: "New messages" });
    await expect(jump).toBeVisible();
    expect(Math.abs((await place(8)) - reading)).toBeLessThan(2); // scrolling rounds to a pixel
    await jump.click();
    await expect(log(organizer).getByText("Brand new")).toBeInViewport();
    await expect(jump).toHaveCount(0);
  });
});

test("the chat passes axe, and fits a phone with long words, in light and dark", async ({
  browser,
  baseURL,
}) => {
  test.slow();
  const names = ["Organizer" + "o".repeat(40), "Player" + "p".repeat(40)];
  await withUsers(
    browser,
    baseURL,
    2,
    async (organizer, player) => {
      const game = await createGame(organizer, { title: `W${Date.now()}${"w".repeat(60)}` });
      const pages = [organizer, player];
      for (const page of pages) await page.setViewportSize({ width: 390, height: 844 });
      const check = async (page: Page, name: string) => {
        await expectAccessible(page, name);
        expect.soft(await overflowing(page), name).toEqual([]);
      };
      await actOn(organizer, await requestSpot(player, game.id), "approve");
      for (const theme of ["light", "dark"] as const) {
        for (const page of pages) await setTheme(page, theme);
        await organizer.goto(`${game.url}/chat`);
        await arrived(organizer);
        await expect(organizer.locator("html")).toHaveAttribute("data-theme", theme);
        if (theme === "light") {
          await expect(organizer.getByRole("heading", { name: "No messages yet" })).toBeVisible();
          await check(organizer, "empty chat");
          await send(organizer, game.id, `Meet here https://example.com/${"x".repeat(120)}`);
          await send(player, game.id, "To be removed");
          await send(player, game.id, "ok");
        }
        await organizer.reload();
        await arrived(organizer);
        await expect(log(organizer)).toContainText("Meet here");
        await check(organizer, `${theme} chat of the organizer`);
        await options(organizer, names[1]).first().click();
        await expect(inSheet(organizer, names[1], "Report message")).toBeVisible();
        await check(organizer, `${theme} options for a message`);
        await inSheet(organizer, names[1], "Remove message").click();
        const confirm = inSheet(organizer, "Remove this message?", "Remove message");
        await expect(confirm).toBeVisible();
        await check(organizer, `${theme} remove a message`);
        await confirm.click();
        await expect(log(organizer)).toContainText("Removed by the organizer");

        await player.goto(game.url);
        await arrived(player);
        await expect(entry(player)).toBeVisible();
        await check(player, `${theme} way into the chat`);
        await player.goto(`${game.url}/chat`);
        await arrived(player);
        // reading it refreshes the game behind it, and that must be done by now
        await player.waitForLoadState("networkidle");
        await player.context().setOffline(true);
        await box(player).fill("a".repeat(950));
        await player.getByRole("button", { name: "Send" }).click();
        await expect(player.getByRole("alert").filter({ hasText: "Not sent." })).toBeVisible();
        await expect(player.getByText("No connection. Trying again.")).toBeVisible();
        await box(player).fill("b".repeat(950));
        await expect(player.getByText("50 left")).toBeVisible();
        await check(player, `${theme} chat without a connection`);
        await player.context().setOffline(false);
      }
    },
    names,
  );
});
