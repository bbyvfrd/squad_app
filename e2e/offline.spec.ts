// A write that never reaches the server must leave the player on the page: refreshing
// while offline becomes a hard navigation and loses the app.
import { expect, test } from "@playwright/test";
import { createGame, expectStatus, withUsers } from "./helpers/booking";

test("an offline write keeps the game page, and works once back online", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 2, async (organizer, page) => {
    const game = await createGame(organizer);
    const context = page.context();
    await page.goto(game.url);
    const gameUrl = page.url();
    const request = page.getByRole("button", { name: /request spot/i });
    const dialog = page.getByRole("dialog");
    await request.click();
    await context.setOffline(true);

    // The level cannot be saved: the sheet says so and stays.
    await dialog.getByText("New to the sport, or just starting out.").click();
    await dialog.getByRole("button", { name: /continue/i }).click();
    await expect(dialog.getByRole("alert")).toContainText("Your level was not saved.");

    // Nor can the request be sent.
    await dialog.getByRole("button", { name: /send request/i }).click();
    await expect(page.getByText("Something went wrong. Try again.")).toBeVisible();
    await expect(page).toHaveURL(gameUrl);
    await expect(page.getByRole("heading", { name: game.title })).toBeVisible();
    await expect(request).toBeEnabled();

    await context.setOffline(false);
    await request.click();
    await dialog.getByRole("button", { name: /skip for now/i }).click();
    await dialog.getByRole("button", { name: /send request/i }).click();
    await expectStatus(page, /pending/i);
  });
});
