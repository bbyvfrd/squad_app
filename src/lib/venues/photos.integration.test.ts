// src/lib/venues/photos.integration.test.ts
// Against the real database and the real storage service, which needs
// SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { config } from "@/lib/config";
import { client, db } from "@/lib/db/client";
import { venues } from "@/lib/db/schema";
import { venuePhotoFiles } from "@/lib/storage";
import { photoPath } from "./photo-files";
import { readVenuePhoto, removeVenuePhoto, setVenuePhoto } from "./photos";
import { getMyVenue, getVenue, listMyVenues } from "./reads";
import { createOwner, insertVenue, venueInput } from "./venues.fixtures";
import { removeVenue, updateVenue } from "./writes";

vi.mock("server-only", () => ({}));

const NOT_FOUND = { code: "NOT_FOUND", status: 404 };
let jpeg: Buffer;

beforeAll(async () => {
  jpeg = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#3a7d44" } })
    .jpeg()
    .toBuffer();
});
afterAll(async () => {
  await client.end();
});

const photoIdOf = async (id: string) => {
  const [row] = await db.select({ p: venues.photoId }).from(venues).where(eq(venues.id, id));
  return row!.p;
};
const stored = (id: string, photoId: string) =>
  Promise.all(
    (["card", "page"] as const).map((s) => venuePhotoFiles.get(photoPath(id, photoId, s))),
  );

describe("a venue's photo", () => {
  it("is on every read once set, and stays when the listing is edited", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    expect((await getVenue(id)).photo).toBeNull();
    await expect(readVenuePhoto(id, "page")).rejects.toMatchObject(NOT_FOUND);

    const photo = await setVenuePhoto(owner, id, jpeg);
    await updateVenue(owner, id, venueInput({ name: "Edited" }));
    expect((await getVenue(id)).photo).toEqual(photo);
    expect((await getMyVenue(owner, id)).photo).toEqual(photo);
    expect((await listMyVenues(owner))[0]!.photo).toEqual(photo);

    const { photoId, bytes } = await readVenuePhoto(id, "page");
    expect(photo.page).toContain(photoId);
    await expect(sharp(bytes).metadata()).resolves.toMatchObject({ format: "webp", width: 900 });
  });

  it("replaces the one before, and deletes its files", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    const first = await setVenuePhoto(owner, id, jpeg);
    const firstId = (await photoIdOf(id))!;
    const second = await setVenuePhoto(owner, id, jpeg);
    expect(second.page).not.toBe(first.page);
    expect(await stored(id, firstId)).toEqual([null, null]);
    expect(await stored(id, (await photoIdOf(id))!)).not.toContain(null);
  });

  it("two at once end as one of them, with its files in place", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    await Promise.all([setVenuePhoto(owner, id, jpeg), setVenuePhoto(owner, id, jpeg)]);
    await expect(readVenuePhoto(id, "card")).resolves.toMatchObject({
      photoId: await photoIdOf(id),
    });
  });

  it("can be removed, twice too", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    await setVenuePhoto(owner, id, jpeg);
    const photoId = (await photoIdOf(id))!;
    await removeVenuePhoto(owner, id);
    await removeVenuePhoto(owner, id);
    expect((await getVenue(id)).photo).toBeNull();
    expect(await stored(id, photoId)).toEqual([null, null]);
  });

  it("goes with the listing", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    await setVenuePhoto(owner, id, jpeg);
    const photoId = (await photoIdOf(id))!;
    await removeVenue(owner, id);
    expect(await photoIdOf(id)).toBeNull();
    expect(await stored(id, photoId)).toEqual([null, null]);
    await expect(readVenuePhoto(id, "page")).rejects.toMatchObject(NOT_FOUND);
    await expect(setVenuePhoto(owner, id, jpeg)).rejects.toMatchObject(NOT_FOUND);
  });

  it("is changed only by the venue's owner", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    const photo = await setVenuePhoto(owner, id, jpeg);
    const other = await createOwner();
    await expect(setVenuePhoto(other, id, jpeg)).rejects.toMatchObject(NOT_FOUND);
    await expect(removeVenuePhoto(other, id)).rejects.toMatchObject(NOT_FOUND);
    expect((await getVenue(id)).photo).toEqual(photo);
  });

  it("is not encoded without end", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    const bad = () => setVenuePhoto(owner, id, Buffer.from("hello"));
    for (let i = 0; i < 30; i++) await expect(bad()).rejects.toMatchObject({ status: 400 });
    await expect(setVenuePhoto(owner, id, jpeg)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("keeps the one it has when the new file is not a photo", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    const photo = await setVenuePhoto(owner, id, jpeg);
    await expect(setVenuePhoto(owner, id, Buffer.from("hello"))).rejects.toMatchObject({
      code: "PHOTO_INVALID",
    });
    expect((await getVenue(id)).photo).toEqual(photo);
  });
});

it("the bucket is closed to the public key: no reading, listing or writing", async () => {
  const owner = await createOwner();
  const id = await insertVenue(owner);
  await setVenuePhoto(owner, id, jpeg);
  const path = photoPath(id, (await photoIdOf(id))!, "page");
  const bucket = createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: false },
  }).storage.from("venue-photos");

  expect((await bucket.download(path)).error).not.toBeNull();
  expect((await bucket.list(id)).data ?? []).toEqual([]);
  const mine = await bucket.upload(`${id}/mine.webp`, jpeg, { contentType: "image/webp" });
  expect(mine.error).not.toBeNull();
  const open = await fetch(`${config.supabaseUrl}/storage/v1/object/public/venue-photos/${path}`);
  expect(open.ok).toBe(false);
});
