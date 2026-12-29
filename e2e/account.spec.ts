// e2e/account.spec.ts
// Password reset, the account page, and reporting and blocking another player
// (docs/engineering/specs/2026-12-24-account-safety-design.md).
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "./helpers/axe";
import {
  api,
  arrived,
  cleanUp,
  createGame,
  overflowing,
  requestSpot,
  setTheme,
  withUsers,
} from "./helpers/booking";
import { canReadMail, emailedCode } from "./helpers/mail";
import { setUpVenue } from "./helpers/venues";

test.afterEach(cleanUp);

const PASSWORD = "password1"; // what helpers/auth.ts signs up with
const NEW_PASSWORD = "another-password2";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const dialog = (page: Page) => page.getByRole("dialog");
const inDialog = (page: Page, name: string | RegExp) =>
  dialog(page).getByRole("button", { name, exact: typeof name === "string" });
const emailOf = async (page: Page) =>
  (await api<{ user: { email: string } }>(page, "GET", "/api/v1/auth/session")).user.email;

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.keyboard.press("Enter");
}

test("a forgotten password is replaced with an emailed code", async ({ browser, baseURL }) => {
  test.skip(!canReadMail, "the emails of a deployment can't be read");
  await withUsers(browser, baseURL, 1, async (page) => {
    await page.goto("/app"); // chooses the player side
    const email = await emailOf(page);
    await page.context().clearCookies();
    await page.goto("/signin?next=/app/my-games");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await page.getByLabel("Email").fill(email);
    await button(page, "Send code").click();
    await expect(page.getByRole("heading", { name: "Enter the code" })).toBeFocused();

    const code = await emailedCode(email, /reset/);
    // a wrong code says so, and the right one still works after it
    await page.getByLabel("Digit 1").fill(code === "000000" ? "111111" : "000000");
    await button(page, "Continue").click();
    await expect(page.getByRole("alert").filter({ hasText: "wrong or has expired" })).toBeVisible();
    await page.getByLabel("Digit 1").fill(code);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeFocused();
    expect(await overflowing(page)).toEqual([]);
    await expectAccessible(page, "a new password");

    await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
    // Until the next page shows, which is slow here, more taps on the button do nothing. The
    // page taps by itself: Playwright can't reach it while another one loads.
    await page.route(/\/app\/my-games$/, async (route) => {
      await new Promise((done) => setTimeout(done, 1000));
      await route.continue();
    });
    let resets = 0;
    page.on("request", (r) => (resets += r.url().endsWith("/auth/reset") ? 1 : 0));
    await page.evaluate(() => {
      const save = document.querySelector<HTMLButtonElement>("button[type=submit]")!;
      setInterval(() => save.click(), 50);
    });
    await expect(page).toHaveURL(/\/app\/my-games$/);
    expect(resets).toBe(1);

    await page.context().clearCookies();
    await signIn(page, email, PASSWORD);
    await expect(
      page.getByRole("alert").filter({ hasText: "Wrong email or password" }),
    ).toBeVisible();
    await signIn(page, email, NEW_PASSWORD);
    await expect(page).toHaveURL(/\/app$/);
  });
});

test("a player changes their password and email", async ({ browser, baseURL }) => {
  test.skip(!canReadMail, "the emails of a deployment can't be read");
  await withUsers(browser, baseURL, 1, async (page) => {
    await page.goto("/app/profile");
    await page.getByRole("link", { name: "Account and security" }).click();
    await expect(page).toHaveURL(/\/app\/account$/);

    await button(page, /^Password/).click();
    await dialog(page)
      .getByLabel(/^Current password/)
      .fill("not-my-password");
    await dialog(page)
      .getByLabel(/^New password/)
      .fill(NEW_PASSWORD);
    await inDialog(page, "Change password").click();
    await expect(dialog(page).getByText("Password not changed")).toBeVisible();
    await dialog(page)
      .getByLabel(/^Current password/)
      .fill(PASSWORD);
    await inDialog(page, "Change password").click();
    await expect(dialog(page)).toHaveCount(0);

    const next = `new-${await emailOf(page)}`;
    await button(page, /^Email/).click();
    await dialog(page).getByLabel("New email").fill(next);
    await dialog(page)
      .getByLabel(/^Your password/)
      .fill(NEW_PASSWORD);
    await inDialog(page, "Send code").click();
    await dialog(page)
      .getByLabel("Six-digit code")
      .fill(await emailedCode(next, /confirm/));
    await inDialog(page, "Change email").click();
    await expect(button(page, /^Email/)).toContainText(next);

    await page.context().clearCookies();
    await signIn(page, next, NEW_PASSWORD);
    await expect(page).toHaveURL(/\/app$/);
  });
});

test("a player reports and blocks an organizer, then unblocks them", async ({
  browser,
  baseURL,
}) => {
  await withUsers(
    browser,
    baseURL,
    2,
    async (organizer, player) => {
      const game = await createGame(organizer);
      await player.goto(game.url);
      await button(player, "Report or block Rude Organizer").click();
      await inDialog(player, "Report").click();
      await dialog(player).getByText("Rude or threatening").click();
      await inDialog(player, "Send report").click();
      await expect(player.getByText("Report sent")).toBeVisible();

      await button(player, "Report or block Rude Organizer").click();
      await inDialog(player, "Block").click();
      await inDialog(player, "Block").click();
      await expect(player).toHaveURL(/\/app\/games$/); // their game is gone
      await player.goto(game.url);
      await expect(player.getByText(game.title)).toHaveCount(0);

      await player.goto("/app/account");
      await button(player, "Unblock Rude Organizer").click();
      await expect(player.getByText("You have not blocked anyone")).toBeVisible();
      await player.goto(game.url);
      await expect(button(player, "Request spot")).toBeVisible();
    },
    ["Rude Organizer"],
  );
});

test("an organizer blocks a player who asked, and the request goes", async ({
  browser,
  baseURL,
}) => {
  await withUsers(
    browser,
    baseURL,
    2,
    async (organizer, player) => {
      const game = await createGame(organizer);
      await requestSpot(player, game.id);
      await organizer.goto(`${game.url}/requests`);
      await button(organizer, "Report or block Rude Player").click();
      await inDialog(organizer, "Block").click();
      await inDialog(organizer, "Block").click();
      await expect(organizer.getByRole("heading", { name: "Pending requests (0)" })).toBeVisible();
      await player.goto(game.url);
      await expect(player.getByText("This game is not available")).toBeVisible();
    },
    ["Organizer", "Rude Player"],
  );
});

test("deleting an account cancels its games and signs out", async ({ browser, baseURL }) => {
  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    const email = await emailOf(organizer);
    const game = await createGame(organizer);
    await requestSpot(player, game.id);

    await organizer.goto("/app/account");
    await button(organizer, "Delete account").click();
    await dialog(organizer)
      .getByLabel(/^Your password/)
      .fill(PASSWORD);
    await inDialog(organizer, "Delete account").click();
    await expect(organizer).toHaveURL(/\/welcome$/);
    await signIn(organizer, email, PASSWORD);
    await expect(
      organizer.getByRole("alert").filter({ hasText: "Wrong email or password" }),
    ).toBeVisible();

    await player.goto(game.url);
    await expect(player.getByText("This game was cancelled").first()).toBeVisible();
    await expect(player.getByText("Deleted account").first()).toBeVisible();
  });
});

test("the account screens pass axe and fit 390px in light and dark", async ({
  browser,
  baseURL,
}) => {
  test.slow();
  await withUsers(
    browser,
    baseURL,
    4,
    async (organizer, player, owner, blocked) => {
      const game = await createGame(organizer);
      await setUpVenue(owner);
      await requestSpot(blocked, game.id);
      const { user } = await api<{ user: { id: string } }>(blocked, "GET", "/api/v1/auth/session");
      for (const page of [player, owner]) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ reducedMotion: "reduce" });
      }
      const audit = async (page: Page, name: string) => {
        await expectAccessible(page, name);
        expect.soft(await overflowing(page), name).toEqual([]);
      };
      await player.goto("/app/account");
      await player.evaluate(
        (id) =>
          fetch(`/api/v1/me/blocks/${id}`, { method: "PUT", headers: { "x-squad-csrf": "1" } }),
        user.id,
      );
      for (const theme of ["light", "dark"] as const) {
        await setTheme(player, theme);
        await player.goto("/app/account");
        await arrived(player);
        await expect(player.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(button(player, /^Unblock /)).toBeVisible();
        await audit(player, `${theme} /app/account`);
        for (const row of [/^Email/, /^Password/, "Delete account"]) {
          await button(player, row).click();
          await expect(dialog(player)).toBeVisible();
          await audit(player, `${theme} ${row} sheet`);
          await inDialog(player, "Close").click();
        }
        await player.goto(game.url);
        const options = button(player, /^Report or block /);
        await options.click();
        await audit(player, `${theme} person sheet`);
        await inDialog(player, "Report").click();
        await expect(inDialog(player, "Send report")).toBeVisible();
        await audit(player, `${theme} report`);
        await inDialog(player, "Close").click();
        await options.click();
        await inDialog(player, "Block").click();
        await expect(inDialog(player, "Not now")).toBeVisible();
        await audit(player, `${theme} block`);

        await setTheme(owner, theme);
        await owner.goto("/venue/account");
        await arrived(owner);
        await expect(button(owner, "Delete account")).toBeVisible();
        await audit(owner, `${theme} /venue/account`);
      }
    },
    ["Abdurrahman Hüseynzadə-Mirzəyevazadəoğlu", "Player", "Owner Of A Venue With A Long Name"],
  );
});
