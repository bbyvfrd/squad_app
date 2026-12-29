// src/lib/venues/photos.integration.test.ts
// Against the real database and the real storage service, which needs
// SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { config } from "@/lib/config";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { venues } from "@/lib/db/schema";
import { venuePhotoFiles } from "@/lib/storage";
import { photoPath } from "./photo-files";
import { addVenuePhoto, arrangeVenuePhotos, readVenuePhoto } from "./photos";
import { getMyVenue, getVenue, listMyVenues } from "./reads";
import { PHOTO_CAP, PHOTO_SIZES } from "./types";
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

const idsOf = async (id: string) => {
  const [row] = await db.select({ ids: venues.photoIds }).from(venues).where(eq(venues.id, id));
  return row!.ids;
};
const stored = (id: string, photoId: string) =>
  Promise.all(PHOTO_SIZES.map((s) => venuePhotoFiles.get(photoPath(id, photoId, s))));
const GONE = PHOTO_SIZES.map(() => null);

async function venueWith(count: number) {
  const owner = await createOwner();
  const id = await insertVenue(owner);
  for (let i = 0; i < count; i++) await addVenuePhoto(owner, id, jpeg);
  return { owner, id, ids: await idsOf(id) };
}
// Eight real uploads would take long: only the count matters.
const pretend = async (id: string, count: number) => {
  const photoIds = Array.from({ length: count }, newId);
  await db.update(venues).set({ photoIds }).where(eq(venues.id, id));
  return photoIds;
};

describe("a venue's photos", () => {
  it("are on every read in the order they were added, and stay when it is edited", async () => {
    const { owner, id } = await venueWith(0);
    expect((await getVenue(id)).photos).toEqual([]);
    const first = await addVenuePhoto(owner, id, jpeg);
    const second = await addVenuePhoto(owner, id, jpeg);
    expect([first.existing, second.existing]).toEqual([false, false]);
    const photos = [first.photo, second.photo];
    await updateVenue(owner, id, venueInput({ name: "Edited" }));
    expect((await getVenue(id)).photos).toEqual(photos);
    expect((await getMyVenue(owner, id)).photos).toEqual(photos);
    expect((await listMyVenues(owner))[0]!.photos).toEqual(photos);
    for (const size of PHOTO_SIZES) {
      expect(photos[0]![size]).toBe(`/api/v1/venues/${id}/photos/${photos[0]!.id}?size=${size}`);
      const bytes = await readVenuePhoto(id, photos[0]!.id, size);
      await expect(sharp(bytes).metadata()).resolves.toMatchObject({ format: "webp" });
    }
  });

  it("all stay when several are added at once", async () => {
    const { owner, id } = await venueWith(0);
    const added = await Promise.all([1, 2, 3].map(() => addVenuePhoto(owner, id, jpeg)));
    expect((await idsOf(id)).sort()).toEqual(added.map((a) => a.photo.id).sort());
  });

  it("the same key twice adds one photo, in turn and in parallel", async () => {
    const { owner, id } = await venueWith(0);
    const key = newId();
    const both = await Promise.all([
      addVenuePhoto(owner, id, jpeg, key),
      addVenuePhoto(owner, id, jpeg, key.toUpperCase()),
    ]);
    expect(both.filter((r) => r.existing)).toHaveLength(1);
    await expect(addVenuePhoto(owner, id, jpeg, key)).resolves.toMatchObject({
      photo: { id: key },
      existing: true,
    });
    expect(await idsOf(id)).toEqual([key]);
    expect(await stored(id, key)).not.toContain(null);
  });

  it("stop at eight, also when the eighth and ninth come at once", async () => {
    const { owner, id } = await venueWith(0);
    const had = await pretend(id, PHOTO_CAP - 1);
    const results = await Promise.allSettled([
      addVenuePhoto(owner, id, jpeg),
      addVenuePhoto(owner, id, jpeg),
    ]);
    const [refused] = results.filter((r) => r.status === "rejected");
    expect(refused!.reason).toMatchObject({ code: "PHOTO_LIMIT", status: 409 });
    const ids = await idsOf(id);
    expect(ids).toHaveLength(PHOTO_CAP);
    expect(ids.slice(0, -1)).toEqual(had);
    // a retry of the eighth is not refused
    await expect(addVenuePhoto(owner, id, jpeg, ids.at(-1))).resolves.toMatchObject({
      existing: true,
    });
  });

  it("get a new order, and the ones left out are deleted with their files", async () => {
    const { owner, id, ids } = await venueWith(3);
    const [a, b, c] = ids as [string, string, string];
    const photos = await arrangeVenuePhotos(owner, id, [c, a]);
    expect(photos.map((p) => p.id)).toEqual([c, a]);
    expect((await getVenue(id)).photos).toEqual(photos);
    expect(await stored(id, b)).toEqual(GONE);
    expect(await stored(id, a)).not.toContain(null);
    await expect(readVenuePhoto(id, b, "page")).rejects.toMatchObject(NOT_FOUND);
    // b is gone already, and another venue's photo can't be claimed
    const other = await venueWith(1);
    await arrangeVenuePhotos(owner, id, [b, other.ids[0]!, a]);
    expect(await idsOf(id)).toEqual([a]);
    expect(await stored(other.id, other.ids[0]!)).not.toContain(null);
    await arrangeVenuePhotos(owner, id, []);
    await arrangeVenuePhotos(owner, id, []);
    expect(await idsOf(id)).toEqual([]);
  });

  it("go with the listing", async () => {
    const { owner, id, ids } = await venueWith(2);
    await removeVenue(owner, id);
    expect(await idsOf(id)).toEqual([]);
    for (const photoId of ids) {
      expect(await stored(id, photoId)).toEqual(GONE);
      await expect(readVenuePhoto(id, photoId, "page")).rejects.toMatchObject(NOT_FOUND);
    }
    await expect(addVenuePhoto(owner, id, jpeg)).rejects.toMatchObject(NOT_FOUND);
    await expect(arrangeVenuePhotos(owner, id, [])).rejects.toMatchObject(NOT_FOUND);
  });

  it("are changed only by the venue's owner", async () => {
    const { id, ids } = await venueWith(1);
    const other = await createOwner();
    await expect(addVenuePhoto(other, id, jpeg)).rejects.toMatchObject(NOT_FOUND);
    await expect(arrangeVenuePhotos(other, id, [])).rejects.toMatchObject(NOT_FOUND);
    expect(await idsOf(id)).toEqual(ids);
  });

  it("stay as they are when the new file is not a photo", async () => {
    const { owner, id, ids } = await venueWith(1);
    await expect(addVenuePhoto(owner, id, Buffer.from("hello"))).rejects.toMatchObject({
      code: "PHOTO_INVALID",
    });
    expect(await idsOf(id)).toEqual(ids);
  });

  it("are not encoded without end", async () => {
    const { owner, id } = await venueWith(0);
    const bad = () => addVenuePhoto(owner, id, Buffer.from("hello"));
    for (let i = 0; i < 12; i++) {
      const tries = await Promise.allSettled(Array.from({ length: 10 }, bad));
      for (const t of tries) expect(t).toMatchObject({ reason: { code: "PHOTO_INVALID" } });
    }
    await expect(addVenuePhoto(owner, id, jpeg)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("from before the wide size show the page's instead", async () => {
    const { id, ids } = await venueWith(1);
    await venuePhotoFiles.remove([photoPath(id, ids[0]!, "wide")]);
    const page = await readVenuePhoto(id, ids[0]!, "page");
    expect(await readVenuePhoto(id, ids[0]!, "wide")).toEqual(page);
    await venuePhotoFiles.remove([photoPath(id, ids[0]!, "card")]);
    await expect(readVenuePhoto(id, ids[0]!, "card")).rejects.toMatchObject(NOT_FOUND);
  });
});

it("the bucket is closed to the public key: no reading, listing or writing", async () => {
  const { id, ids } = await venueWith(1);
  const path = photoPath(id, ids[0]!, "page");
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
