// e2e/invite.spec.ts
// The invite link, from the organizer's phone to a new player's request.
import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/axe";
import {
  cleanUp,
  cleanUpLater,
  createGame,
  overflowing,
  setTheme,
  withUsers,
} from "./helpers/booking";

test.afterEach(cleanUp);

test("an invited player sees the game, signs up and comes back to it", async ({
  browser,
  baseURL,
}) => {
  test.slow();
  await withUsers(browser, baseURL, 1, async (organizer) => {
    const title = `Invite ${Date.now()}`;
    const { id } = await createGame(organizer, { title, sport: "padel" });
    await organizer.goto(`/app/games/${id}`);
    await expect(organizer.getByRole("button", { name: /^Invite players/ })).toBeVisible();
    // the organizer is a player, so the link leads to the game itself
    await organizer.goto(`/g/${id}`);
    await expect(organizer).toHaveURL(new RegExp(`/app/games/${id}$`));

    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
    try {
      const guest = await context.newPage();
      const html = await (await guest.request.get(`/g/${id}`)).text();
      const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? "";
      expect(image).toBe(`${new URL(baseURL!).origin}/g/${id}/poster`);
      const poster = await guest.request.get(image);
      expect(poster.status()).toBe(200);
      expect(poster.headers()["content-type"]).toBe("image/png");

      await guest.goto(`/g/${id}`);
      await expect(guest.getByRole("heading", { name: title })).toBeVisible();
      await guest.getByRole("link", { name: "Request a spot" }).click();
      await expect(guest).toHaveURL(/\/signup\?next=/);
      await guest.getByLabel("Full name").fill("Invited Player");
      await guest.getByLabel("Email").fill(`e2e-invite-${Date.now()}@example.com`);
      await guest.getByLabel("Password", { exact: true }).fill("password1");
      await guest.getByRole("button", { name: /create account/i }).click();
      await expect(guest).toHaveURL(/\/intent\?next=/);
      await cleanUpLater(context);
      await guest.getByRole("button", { name: "Padel" }).click();
      await guest.getByRole("button", { name: /continue/i }).click();
      await expect(guest).toHaveURL(new RegExp(`/app/games/${id}$`));
      await expect(guest.getByRole("button", { name: "Request spot" })).toBeVisible();

      // the sport picked on the way is on Profile
      await guest.goto("/app/profile");
      await expect(guest.getByRole("button", { name: /^Your sports/ })).toContainText("Padel");
    } finally {
      await context.close();
    }
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`the invite page is accessible and fits a small phone in ${theme}`, async ({
    browser,
    baseURL,
  }) => {
    await withUsers(browser, baseURL, 1, async (organizer) => {
      const { id } = await createGame(organizer, {
        title: "A very long title for a game with Averyveryverylongunbrokenwordinside",
      });
      const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 } });
      const guest = await context.newPage();
      await setTheme(guest, theme);
      await guest.goto(`/g/${id}`);
      await expectAccessible(guest, `/g ${theme}`);
      expect(await overflowing(guest)).toEqual([]);
      await context.close();
    });
  });
}

test("a link to no game says so", async ({ page }) => {
  const res = await page.goto("/g/00000000-0000-4000-8000-000000000000");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This game is not available" })).toBeVisible();
});
