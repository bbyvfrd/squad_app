// src/lib/profile/photos.integration.test.ts
// Against the real database and the real storage service, which needs
// SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PASSWORD, signUp } from "@/lib/account/account.fixtures";
import { deleteAccount } from "@/lib/account/delete";
import { claimAccountType } from "@/lib/auth/account";
import { createUser, gameInput, hoursFromNow } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import {
  actOnParticipation,
  listRequestsForOrganizer,
  requestSpot,
} from "@/lib/booking/participations";
import { getGameDetail } from "@/lib/booking/reads";
import { readChat } from "@/lib/chat/reads";
import { sendMessage } from "@/lib/chat/writes";
import { config } from "@/lib/config";
import { client, db } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";
import { blockPlayer, listBlocked } from "@/lib/safety/writes";
import { profilePhotoFiles } from "@/lib/storage";
import { avatarUrl, PHOTO_SIZES, pictureOf } from "./avatars";
import { photoPath } from "./photo-files";
import { readPhoto, removePhoto, setPhoto } from "./photos";
import { getProfile } from "./reads";
import { updateProfile } from "./writes";

vi.mock("server-only", () => ({}));

const NOT_FOUND = { code: "NOT_FOUND", status: 404 };
const NO_FILES = [null, null];
let jpeg: Buffer;

beforeAll(async () => {
  jpeg = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#3a7d44" } })
    .withExif({ IFD3: { GPSLatitude: "40/1 24/1 0/1", GPSLatitudeRef: "N" } })
    .jpeg()
    .toBuffer();
});
afterAll(async () => {
  await client.end();
});

const read = (id: string) => getProfile({ id, email: `${id}@example.com` });
const photoIdOf = async (id: string) => {
  const [row] = await db.select({ p: profiles.photoId }).from(profiles).where(eq(profiles.id, id));
  return row!.p;
};
const stored = (id: string, photoId: string) =>
  Promise.all(PHOTO_SIZES.map((size) => profilePhotoFiles.get(photoPath(id, photoId, size))));

async function withPhoto(name = "Photo Player") {
  const id = await createUser(name);
  await setPhoto(id, jpeg);
  return { id, photoId: (await photoIdOf(id))! };
}

describe("a player's photo", () => {
  it("is square, in two sizes, and carries nothing of where it was taken", async () => {
    const { id, photoId } = await withPhoto();
    expect(await read(id)).toMatchObject({ hasPhoto: true, picture: expect.any(String) });
    expect((await read(id)).picture).toContain(photoId);
    for (const [size, side] of [
      ["small", 144],
      ["large", 512],
    ] as const) {
      const { bytes } = await readPhoto(id, size);
      const about = await sharp(bytes).metadata();
      expect(about).toMatchObject({ format: "webp", width: side, height: side });
      expect(about.exif).toBeUndefined();
    }
  });

  it("replaces the one before, and deletes its files", async () => {
    const { id, photoId: first } = await withPhoto();
    await setPhoto(id, jpeg);
    const second = (await photoIdOf(id))!;
    expect(second).not.toBe(first);
    expect(await stored(id, first)).toEqual(NO_FILES);
    expect(await stored(id, second)).not.toContain(null);
  });

  it("two at once end as one of them, with its files in place", async () => {
    const id = await createUser("Double Tap");
    await Promise.all([setPhoto(id, jpeg), setPhoto(id, jpeg)]);
    await expect(readPhoto(id, "small")).resolves.toMatchObject({ photoId: await photoIdOf(id) });
  });

  it("can be removed, twice too, and brings back the avatar from before", async () => {
    const id = await createUser("Back Again");
    await updateProfile(id, { avatar: "woman-2" });
    await setPhoto(id, jpeg);
    const photoId = (await photoIdOf(id))!;
    await removePhoto(id);
    await removePhoto(id);
    expect(await read(id)).toMatchObject({
      picture: avatarUrl("woman-2"),
      avatar: "woman-2",
      hasPhoto: false,
    });
    expect(await stored(id, photoId)).toEqual(NO_FILES);
    await expect(readPhoto(id, "small")).rejects.toMatchObject(NOT_FOUND);
  });

  it("makes way for an avatar, but not for another change", async () => {
    const { id, photoId } = await withPhoto();
    await updateProfile(id, { name: "New Name" });
    expect((await read(id)).hasPhoto).toBe(true);
    await updateProfile(id, { avatar: "man-5" });
    expect(await read(id)).toMatchObject({ picture: avatarUrl("man-5"), hasPhoto: false });
    expect(await stored(id, photoId)).toEqual(NO_FILES);
  });

  it("stays when the avatar comes with a city we don't have", async () => {
    const { id, photoId } = await withPhoto();
    await expect(updateProfile(id, { avatar: "man-5", city: "atlantis" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(await photoIdOf(id)).toBe(photoId);
    expect(await stored(id, photoId)).not.toContain(null);
  });

  it("stays when the new file is not a photo", async () => {
    const { id, photoId } = await withPhoto();
    await expect(setPhoto(id, Buffer.from("hello"))).rejects.toMatchObject({
      code: "PHOTO_INVALID",
      status: 400,
    });
    expect(await photoIdOf(id)).toBe(photoId);
  });

  it("is not for a venue account", async () => {
    const id = await createUser("Venue Owner");
    await db.transaction((tx) => claimAccountType(tx, id, "venue"));
    await expect(setPhoto(id, jpeg)).rejects.toMatchObject({ code: "WRONG_ACCOUNT_TYPE" });
    expect(await photoIdOf(id)).toBeNull();
  });

  it("goes with the account", async () => {
    const user = await signUp("Going Away");
    await updateProfile(user.id, { avatar: "woman-1" });
    await setPhoto(user.id, jpeg);
    const photoId = (await photoIdOf(user.id))!;
    await deleteAccount(user, PASSWORD);
    const [gone] = await db.select().from(profiles).where(eq(profiles.id, user.id));
    expect(gone).toMatchObject({ avatar: null, photoId: null });
    expect(await stored(user.id, photoId)).toEqual(NO_FILES);
    await expect(readPhoto(user.id, "small")).rejects.toMatchObject(NOT_FOUND);
  });
});

it("everyone else sees the photo or avatar wherever the name is", async () => {
  const { id: organizer, photoId } = await withPhoto("Shown Organizer");
  const player = await createUser("Shown Player");
  await updateProfile(player, { avatar: "woman-6" });
  const { id } = await createGame(organizer, gameInput({ startsAt: hoursFromNow(2400) }));
  const spot = await requestSpot(player, id);

  const photo = pictureOf(organizer, { avatar: null, photoId });
  const avatar = avatarUrl("woman-6");
  const requests = await listRequestsForOrganizer(organizer, id);
  expect(requests.map((r) => r.player)).toContainEqual({
    id: player,
    name: "Shown Player",
    picture: avatar,
  });

  await actOnParticipation(organizer, spot.id, "approve");
  const seen = await getGameDetail(player, id);
  expect(seen.organizer).toEqual({ id: organizer, name: "Shown Organizer", picture: photo });
  expect(seen.roster.map((p) => p.picture)).toContain(avatar);

  await sendMessage(organizer, id, "See you there");
  const [message] = (await readChat(player, id)).messages;
  expect(message!.author!.picture).toBe(photo);

  await blockPlayer(player, organizer);
  expect((await listBlocked(player))[0]!.picture).toBe(photo);
});

it("the bucket is closed to the public key: no reading, listing or writing", async () => {
  const { id, photoId } = await withPhoto();
  const path = photoPath(id, photoId, "large");
  const bucket = createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: false },
  }).storage.from("profile-photos");

  expect((await bucket.download(path)).error).not.toBeNull();
  expect((await bucket.list(id)).data ?? []).toEqual([]);
  const mine = await bucket.upload(`${id}/mine.webp`, jpeg, { contentType: "image/webp" });
  expect(mine.error).not.toBeNull();
  const open = await fetch(`${config.supabaseUrl}/storage/v1/object/public/profile-photos/${path}`);
  expect(open.ok).toBe(false);
});
