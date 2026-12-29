// src/lib/venues/photos.ts
// A venue's one cover photo. `ownerId` MUST come from the verified session.
import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { takeAttempt } from "@/lib/auth/limits";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { venues } from "@/lib/db/schema";
import { venuePhotoFiles } from "@/lib/storage";
import { VenueError } from "./errors";
import { discardPhoto, photoPath } from "./photo-files";
import { photoFiles } from "./photo-image";
import { photoUrls } from "./photo-urls";
import { PHOTO_SIZES, type PhotoSize, type VenuePhoto } from "./types";

const ownedLive = (ownerId: string, id: string) =>
  and(eq(venues.id, id), eq(venues.ownerId, ownerId), isNull(venues.deletedAt));

// Points the listing at another photo, or none, and returns the one it had. The lock makes two
// uploads take turns, so each old photo is returned, and then deleted, once.
async function swapPhoto(ownerId: string, id: string, photoId: string | null) {
  return db.transaction(async (tx) => {
    const [had] = await tx
      .select({ photoId: venues.photoId })
      .from(venues)
      .where(ownedLive(ownerId, id))
      .for("update");
    if (!had) throw new VenueError("NOT_FOUND");
    if (had.photoId !== photoId) {
      await tx.update(venues).set({ photoId, updatedAt: new Date() }).where(eq(venues.id, id));
    }
    return had.photoId;
  });
}

// The files go first and the listing points to them after, so it never names a missing photo.
export async function setVenuePhoto(
  ownerId: string,
  id: string,
  bytes: Uint8Array,
): Promise<VenuePhoto> {
  const [mine] = await db.select({ id: venues.id }).from(venues).where(ownedLive(ownerId, id));
  if (!mine) throw new VenueError("NOT_FOUND"); // before the costly part
  await takeAttempt("photo", ownerId);
  const files = await photoFiles(bytes);
  const photoId = newId();
  let old: string | null;
  try {
    await Promise.all(
      PHOTO_SIZES.map((size) =>
        venuePhotoFiles.put(photoPath(id, photoId, size), files[size], "image/webp"),
      ),
    );
    old = await swapPhoto(ownerId, id, photoId);
  } catch (err) {
    await discardPhoto(id, photoId);
    throw err;
  }
  if (old) await discardPhoto(id, old);
  return photoUrls(id, photoId);
}

// Without a photo already is a success too.
export async function removeVenuePhoto(ownerId: string, id: string): Promise<void> {
  const old = await swapPhoto(ownerId, id, null);
  if (old) await discardPhoto(id, old);
}

// The photo a live venue has now.
export async function readVenuePhoto(
  id: string,
  size: PhotoSize,
): Promise<{ photoId: string; bytes: Uint8Array }> {
  const [venue] = await db
    .select({ photoId: venues.photoId })
    .from(venues)
    .where(and(eq(venues.id, id), isNull(venues.deletedAt)));
  if (!venue?.photoId) throw new VenueError("NOT_FOUND");
  const bytes = await venuePhotoFiles.get(photoPath(id, venue.photoId, size));
  if (!bytes) throw new VenueError("NOT_FOUND");
  return { photoId: venue.photoId, bytes };
}
