// src/lib/venues/photo-image.test.ts
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { photoFiles } from "./photo-image";

vi.mock("server-only", () => ({}));

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#3a7d44" } });
const INVALID = { code: "PHOTO_INVALID", status: 400 };

describe("photoFiles", () => {
  it("makes every size as WebP", async () => {
    const files = await photoFiles(await picture(3000, 2000).jpeg().toBuffer());
    await expect(sharp(files.page).metadata()).resolves.toMatchObject({
      format: "webp",
      width: 1600,
      height: 1067,
    });
    // covers a card in the list
    await expect(sharp(files.wide).metadata()).resolves.toMatchObject({
      format: "webp",
      width: 800,
      height: 533,
    });
    // the short side covers a small card
    await expect(sharp(files.card).metadata()).resolves.toMatchObject({
      format: "webp",
      width: 600,
      height: 400,
    });
  });

  it.each(["png", "webp"] as const)("takes %s, and never enlarges", async (format) => {
    const files = await photoFiles(await picture(200, 100).toFormat(format).toBuffer());
    for (const file of Object.values(files)) {
      await expect(sharp(file).metadata()).resolves.toMatchObject({ width: 200, height: 100 });
    }
  });

  it("turns the photo upright and drops where and how it was taken", async () => {
    const taken = await picture(300, 200)
      .withExif({ IFD0: { Make: "Phone" }, IFD3: { GPSLatitude: "40/1 24/1 0/1" } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(taken).metadata()).exif).toBeDefined();
    const { page } = await photoFiles(taken);
    const kept = await sharp(page).metadata();
    expect(kept).toMatchObject({ width: 200, height: 300 });
    expect(kept.exif).toBeUndefined();
    expect(kept.orientation).toBeUndefined();
  });

  it("refuses what is not a photo, whatever it is called", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
    for (const bytes of ["", "hello", svg, "GIF89a"]) {
      await expect(photoFiles(Buffer.from(bytes))).rejects.toMatchObject(INVALID);
    }
  });

  it("refuses a photo that is cut short", async () => {
    const whole = await picture(800, 600).jpeg().toBuffer();
    await expect(photoFiles(whole.subarray(0, 200))).rejects.toMatchObject(INVALID);
  });

  it("refuses more pixels than it is safe to decode", async () => {
    const huge = await picture(10_000, 6_000).png().toBuffer();
    await expect(photoFiles(huge)).rejects.toMatchObject(INVALID);
  });
});
