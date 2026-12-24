// e2e/notifications.spec.ts
import { expect, test, type Page } from "@playwright/test";
import {
  actOn,
  api,
  arrived,
  cleanUp,
  createGame,
  openPlaceholder,
  overflowing,
  requestSpot,
  setTheme,
  withUsers,
} from "./helpers/booking";
import { expectAccessible } from "./helpers/axe";

test.afterEach(cleanUp);

const link = (page: Page, name: string | RegExp) => page.getByRole("link", { name });
const bell = (page: Page) => link(page, /^Notifications/);

test("a request and its answer reach the other side, and opening the list reads it", async ({
  browser,
  baseURL,
}) => {
  await withUsers(
    browser,
    baseURL,
    2,
    async (organizer, player) => {
      const game = await createGame(organizer);
      await organizer.goto("/app");
      await expect(bell(organizer)).toHaveAccessibleName("Notifications");
      await requestSpot(player, game.id);

      // The organizer sees the count, opens the list and goes to the request.
      await organizer.reload();
      await expect(bell(organizer)).toHaveAccessibleName("Notifications, 1 new");
      await bell(organizer).click();
      await expect(organizer.getByRole("heading", { name: "Notifications" })).toBeVisible();
      const asked = link(organizer, /New: Nigar Aliyeva asked for a spot/);
      await expect(asked).toContainText(game.title);
      await asked.click();
      await expect(organizer).toHaveURL(`${game.url}/requests`);
      await organizer.getByRole("button", { name: /approve/i }).click();
      await expect(organizer.getByRole("button", { name: /approv/i })).toHaveCount(0);

      // Seen, so the bell is quiet again and the list no longer calls it new.
      await organizer.goto("/app");
      await expect(bell(organizer)).toHaveAccessibleName("Notifications");
      await bell(organizer).click();
      await expect(link(organizer, /^Nigar Aliyeva asked for a spot/)).toBeVisible();

      // The player hears the answer, and Back from the game leads to the list.
      await player.goto("/app/notifications");
      await link(player, /New: Your spot is confirmed/).click();
      await expect(player).toHaveURL(game.url);
      await link(player, "Back").click();
      await expect(player).toHaveURL(/\/app\/notifications$/);
      await link(player, "Back").click();
      await expect(bell(player)).toHaveAccessibleName("Notifications");
    },
    ["Olga Mammadova", "Nigar Aliyeva"],
  );
});

test("the job can be called by anyone, tells nothing, and reminds nobody early", async ({
  browser,
  baseURL,
  request,
}) => {
  await withUsers(browser, baseURL, 1, async (organizer) => {
    // made just now, so its organizer needs no reminder
    await createGame(organizer, { startsAt: new Date(Date.now() + 3_600_000).toISOString() });
    const res = await request.post("/api/jobs/reminders");
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
    const { items } = await api<{ items: unknown[] }>(organizer, "GET", "/api/v1/me/notifications");
    expect(items).toEqual([]);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`the list is accessible and fits a narrow phone, ${theme}`, async ({ browser, baseURL }) => {
    await withUsers(browser, baseURL, 2, async (organizer, player) => {
      await setTheme(player, theme);
      await player.setViewportSize({ width: 320, height: 700 });
      await player.goto("/app/notifications");
      await expect(player.getByRole("heading", { name: "Nothing yet" })).toBeVisible();
      await expectAccessible(player, `no notifications, ${theme}`);

      const long = await createGame(organizer, { title: "W".repeat(80) });
      await actOn(organizer, await requestSpot(player, long.id), "approve");
      const declined = await createGame(organizer);
      await actOn(organizer, await requestSpot(player, declined.id), "decline");
      await api(organizer, "PATCH", `/api/v1/games/${long.id}`, { action: "cancel" });
      await player.reload();
      await arrived(player);
      await expect(link(player, /New: /)).toHaveCount(3);
      await expectAccessible(player, `new notifications, ${theme}`);
      expect(await overflowing(player)).toEqual([]);

      await player.reload();
      await arrived(player);
      await expect(link(player, /New: /)).toHaveCount(0);
      await expectAccessible(player, `seen notifications, ${theme}`);

      await openPlaceholder(player, "/app/notifications");
      expect(await overflowing(player)).toEqual([]);
    });
  });
}
