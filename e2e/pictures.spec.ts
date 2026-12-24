// The picture of a player: a photo of their own or one of our avatars, and who sees it.
import { expect, request, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { expectAccessible } from "./helpers/axe";
import { cleanUp, createGame, overflowing, setTheme, withUsers } from "./helpers/booking";

test.afterEach(cleanUp);

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const mine = (page: Page) => button(page, "Change your picture");
const sheet = (page: Page) => page.getByRole("dialog");
const address = (of: Locator) => of.locator("img").first();
const loaded = (image: Locator) =>
  expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);

async function openPicture(page: Page) {
  // Again until it answers: a tap before the page is interactive goes nowhere.
  await expect(async () => {
    await mine(page).click();
    await expect(sheet(page)).toBeVisible({ timeout: 1000 });
  }).toPass();
}
async function save(page: Page) {
  await button(page, "Save").click();
  await expect(sheet(page)).toHaveCount(0);
}

test("a player picks an avatar, adds a photo that others see, and removes it", async ({
  browser,
  baseURL,
}) => {
  test.slow(); // both sides, one after the other
  // Upright and larger than what is kept, as a phone's photo is: red above, green below.
  const half = { width: 1500, height: 1000, channels: 3 as const };
  const photo = await sharp({ create: { ...half, height: 2000, background: "#2f5d3a" } })
    .composite([{ input: { create: { ...half, background: "#c0392b" } }, top: 0, left: 0 }])
    .jpeg()
    .toBuffer();

  await withUsers(browser, baseURL, 2, async (organizer, player) => {
    await organizer.setViewportSize({ width: 390, height: 844 });
    await setTheme(player, "dark");
    const game = await createGame(organizer);

    // Nobody starts without a picture.
    await organizer.goto("/app/profile");
    await expect(address(mine(organizer))).toHaveAttribute("src", /^\/avatars\/any-\d\.svg$/);
    await loaded(address(mine(organizer)));

    await openPicture(organizer);
    await expect(button(organizer, "Save")).toBeDisabled();
    await sheet(organizer).getByRole("radio", { name: "Women" }).click();
    await sheet(organizer).getByRole("radio", { name: "Blue headscarf" }).check();
    await expectAccessible(organizer, "avatars");
    expect(await overflowing(organizer)).toEqual([]);
    await save(organizer);
    await expect(address(mine(organizer))).toHaveAttribute("src", "/avatars/woman-4.svg");

    // A file that is no picture is refused before anything is sent.
    await openPicture(organizer);
    const file = organizer.getByLabel("Photo file");
    await file.setInputFiles({
      name: "notes.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("not a picture"),
    });
    await expect(organizer.getByText("Choose a JPEG, PNG or WebP photo.")).toBeVisible();

    await file.setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: photo });
    const box = organizer.getByRole("group", { name: /^Your photo in the circle/ });
    await expect(box).toBeVisible();
    await expectAccessible(organizer, "fitting a photo");
    expect(await overflowing(organizer)).toEqual([]);
    // Zoomed in and dragged down as far as it goes: only the red top is left in the square.
    await organizer.getByRole("slider", { name: "Zoom" }).fill("2");
    const at = (await box.boundingBox())!;
    await organizer.mouse.move(at.x + at.width / 2, at.y + 10);
    await organizer.mouse.down();
    await organizer.mouse.move(at.x + at.width / 2, at.y + at.height * 3, { steps: 5 });
    await organizer.mouse.up();
    await save(organizer);
    // First shown from the browser itself, then from where everyone gets it.
    await expect(address(mine(organizer))).toHaveAttribute("src", /^\/api\/v1\/players\//);
    await loaded(address(mine(organizer)));

    await player.goto(game.url);
    const seen = player.locator('img[src*="/photo?v="]').first();
    await loaded(seen);
    await expectAccessible(player, "game with a photo");
    const url = (await seen.getAttribute("src"))!;
    const { caching, colors } = await player.evaluate(async (from) => {
      const res = await fetch(from);
      const picture = await createImageBitmap(await res.blob());
      const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d")!;
      context.drawImage(picture, 0, 0);
      return {
        caching: res.headers.get("cache-control"),
        colors: [5, picture.height - 5].map((y) => [...context.getImageData(70, y, 1, 1).data]),
      };
    }, url);
    for (const [red, green] of colors) expect(red).toBeGreaterThan(green! * 2);

    // Only signed-in people see it, and a browser keeps it.
    expect(caching).toBe("private, max-age=31536000, immutable");
    const anyone = await request.newContext({ baseURL });
    expect((await anyone.get(url)).status()).toBe(401);
    await anyone.dispose();

    // Without the photo, the avatar from before is back, for everyone.
    await openPicture(organizer);
    await button(organizer, "Remove photo").click();
    await save(organizer);
    await expect(address(mine(organizer))).toHaveAttribute("src", "/avatars/woman-4.svg");
    await player.reload();
    await expect(player.locator('img[src="/avatars/woman-4.svg"]').first()).toBeVisible();
    await expect(player.locator('img[src*="/photo?v="]')).toHaveCount(0);
    expect(await player.evaluate(async (gone) => (await fetch(gone)).status, `${url}&again`)).toBe(
      404,
    );
  });
});

test("a new player picks a sport and an avatar right after signing up, and gets both", async ({
  browser,
  baseURL,
}) => {
  await withUsers(browser, baseURL, 2, async (player, organizer) => {
    await createGame(organizer, { sport: "padel" });
    await player.setViewportSize({ width: 390, height: 844 });
    await player.goto("/intent");
    const woman = button(player, "Woman");
    await expect(async () => {
      await woman.click();
      await expect(woman).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
    }).toPass();
    const given = (await address(woman).getAttribute("src"))!;
    expect(given).toMatch(/^\/avatars\/woman-\d\.svg$/);
    await button(player, "Padel").click();
    await expectAccessible(player, "how will you use SQUAD");
    expect(await overflowing(player)).toEqual([]);
    await player.getByRole("button", { name: /continue/i }).click();
    await expect(player).toHaveURL(/\/app$/);
    await expect(player.getByRole("heading", { name: "Games in your sports" })).toBeVisible();
    await player.goto("/app/profile");
    await expect(address(mine(player))).toHaveAttribute("src", given);
  });
});
