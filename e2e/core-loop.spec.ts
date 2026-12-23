// e2e/core-loop.spec.ts
import { expect, test } from "@playwright/test";
import { expectStatus, signedInPage, tomorrowInBaku } from "./helpers/booking";

test("organizer creates, player requests, organizer approves, player is confirmed", async ({
  browser,
  baseURL,
}) => {
  const organizer = await signedInPage(browser, baseURL);
  const player = await signedInPage(browser, baseURL);
  const title = `Core loop ${Date.now()}`;

  // Organizer creates a game.
  await organizer.page.goto("/app/games/new");
  await organizer.page.getByRole("button", { name: "Football" }).click();
  await organizer.page.getByLabel("Title").fill(title);
  await organizer.page.getByLabel("Date").fill(tomorrowInBaku());
  await organizer.page.getByLabel("Start time").fill("19:30");
  await organizer.page.getByRole("button", { name: /create game/i }).click();
  await expect(organizer.page).toHaveURL(/\/app\/games\/[0-9a-f-]{36}$/);
  await expect(organizer.page.getByRole("heading", { name: title })).toBeVisible();
  const gameUrl = organizer.page.url();

  // Player requests a spot.
  await player.page.goto(gameUrl);
  await player.page.getByRole("button", { name: /request spot/i }).click();
  await player.page.getByRole("button", { name: /skip for now/i }).click();
  await player.page.getByRole("button", { name: /send request/i }).click();
  await expectStatus(player.page, /pending/i);

  // Organizer approves it.
  await organizer.page.goto(`${gameUrl}/requests`);
  await organizer.page
    .getByRole("button", { name: /approve/i })
    .first()
    .click();
  // /approv/ also matches the in flight "Approving", so this waits for the row to go
  await expect(organizer.page.getByRole("button", { name: /approv/i })).toHaveCount(0);

  // Player sees Confirmed.
  await player.page.reload();
  await expectStatus(player.page, /confirmed/i);

  // Both find it again under My games.
  const listed = { name: new RegExp(title) };
  await player.page.goto("/app/my-games?role=playing");
  await expect(player.page.getByRole("link", listed)).toContainText("Confirmed");
  await organizer.page.goto("/app/my-games?role=hosting");
  await expect(organizer.page.getByRole("link", listed)).toContainText("Hosting");

  await organizer.context.close();
  await player.context.close();
});

test("a create whose answer is lost does not create a second game on retry", async ({
  browser,
  baseURL,
}) => {
  const { context, page } = await signedInPage(browser, baseURL);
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

  await context.close();
});
