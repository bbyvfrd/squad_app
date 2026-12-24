// src/lib/profile/photos.ts
// A player's one photo. `profileId` MUST come from the verified session, except to read.
import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { takeAttempt } from "@/lib/auth/limits";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { profiles } from "@/lib/db/schema";
import { profilePhotoFiles } from "@/lib/storage";
import { encodePhoto, UnreadablePhoto } from "@/lib/storage/photo-image";
import { PHOTO_SIZES, type PhotoSize } from "./avatars";
import { ProfileError } from "./errors";
import { discardPhoto, photoPath } from "./photo-files";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const live = (id: string) => and(eq(profiles.id, id), isNull(profiles.deletedAt));

// The photo a profile has. The lock makes two changes take turns, so each old photo is
// returned, and then deleted, once.
export async function lockPhoto(tx: Tx, profileId: string): Promise<string | null> {
  const [had] = await tx
    .select({ photoId: profiles.photoId })
    .from(profiles)
    .where(live(profileId))
    .for("update");
  if (!had) throw new ProfileError("NOT_FOUND");
  return had.photoId;
}

async function swapPhoto(profileId: string, photoId: string | null): Promise<string | null> {
  return db.transaction(async (tx) => {
    const old = await lockPhoto(tx, profileId);
    if (old !== photoId) {
      await tx
        .update(profiles)
        .set({ photoId, updatedAt: new Date() })
        .where(eq(profiles.id, profileId));
    }
    return old;
  });
}

// Square, from the middle: the browser has already cut out what the person chose.
async function photoFiles(bytes: Uint8Array): Promise<Record<PhotoSize, Uint8Array>> {
  try {
    return await encodePhoto(bytes, {
      small: { width: 144, height: 144, fit: "cover" },
      large: { width: 512, height: 512, fit: "cover" },
    });
  } catch (err) {
    throw err instanceof UnreadablePhoto ? new ProfileError("PHOTO_INVALID") : err;
  }
}

// The files go first and the profile points to them after, so it never names a missing photo.
export async function setPhoto(profileId: string, bytes: Uint8Array): Promise<void> {
  await ensureClientProfile(profileId); // before the costly part
  await takeAttempt("photo", profileId);
  const files = await photoFiles(bytes);
  const photoId = newId();
  let old: string | null;
  try {
    await Promise.all(
      PHOTO_SIZES.map((size) =>
        profilePhotoFiles.put(photoPath(profileId, photoId, size), files[size], "image/webp"),
      ),
    );
    old = await swapPhoto(profileId, photoId);
  } catch (err) {
    await discardPhoto(profileId, photoId);
    throw err;
  }
  if (old) await discardPhoto(profileId, old);
}

// Back to the avatar. Without a photo already is a success too.
export async function removePhoto(profileId: string): Promise<void> {
  const old = await swapPhoto(profileId, null);
  if (old) await discardPhoto(profileId, old);
}

// The photo a person has now.
export async function readPhoto(
  profileId: string,
  size: PhotoSize,
): Promise<{ photoId: string; bytes: Uint8Array }> {
  const [row] = await db
    .select({ photoId: profiles.photoId })
    .from(profiles)
    .where(live(profileId));
  if (!row?.photoId) throw new ProfileError("NOT_FOUND");
  const bytes = await profilePhotoFiles.get(photoPath(profileId, row.photoId, size));
  if (!bytes) throw new ProfileError("NOT_FOUND");
  return { photoId: row.photoId, bytes };
}
