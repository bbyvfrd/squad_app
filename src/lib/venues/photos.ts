// src/lib/venues/photos.ts
// A venue's photos, up to PHOTO_CAP, in the owner's order. The first is the cover. `ownerId`
// MUST come from the verified session.
import "server-only";
import { and, arrayContains, eq, isNull } from "drizzle-orm";
import { takeAttempt } from "@/lib/auth/limits";
import type { Tx } from "@/lib/booking/facts";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { venues } from "@/lib/db/schema";
import { venuePhotoFiles } from "@/lib/storage";
import { isVenueError, VenueError } from "./errors";
import { discardPhotos, photoPath } from "./photo-files";
import { photoFiles } from "./photo-image";
import { photoUrls } from "./photo-urls";
import { PHOTO_CAP, PHOTO_SIZES, type PhotoSize, type VenuePhoto } from "./types";

const ownedLive = (ownerId: string, id: string) =>
  and(eq(venues.id, id), eq(venues.ownerId, ownerId), isNull(venues.deletedAt));

// The photos of one's own venue. The lock makes two changes take turns, so none is lost.
export async function lockPhotos(tx: Tx, ownerId: string, id: string): Promise<string[]> {
  const [venue] = await tx
    .select({ photoIds: venues.photoIds })
    .from(venues)
    .where(ownedLive(ownerId, id))
    .for("update");
  if (!venue) throw new VenueError("NOT_FOUND");
  return venue.photoIds;
}

const save = (tx: Tx, id: string, photoIds: string[]) =>
  tx.update(venues).set({ photoIds, updatedAt: new Date() }).where(eq(venues.id, id));

// Adds one photo after the others. `idempotencyKey` (a UUID the caller keeps across retries)
// becomes the photo's id, as in createVenue: sending it again changes nothing. The files go
// first and the listing points to them after, so it never names a missing photo.
export async function addVenuePhoto(
  ownerId: string,
  id: string,
  bytes: Uint8Array,
  idempotencyKey?: string,
): Promise<{ photo: VenuePhoto; existing: boolean }> {
  const photoId = idempotencyKey?.toLowerCase() ?? newId(); // Postgres returns ids in lower case
  const photo = photoUrls(id, photoId);
  // Before the costly part, and again under the lock.
  const [mine] = await db
    .select({ photoIds: venues.photoIds })
    .from(venues)
    .where(ownedLive(ownerId, id));
  if (!mine) throw new VenueError("NOT_FOUND");
  if (mine.photoIds.includes(photoId)) return { photo, existing: true };
  if (mine.photoIds.length >= PHOTO_CAP) throw new VenueError("PHOTO_LIMIT");
  await takeAttempt("venuePhoto", ownerId);
  const files = await photoFiles(bytes);

  await Promise.all(
    PHOTO_SIZES.map((size) =>
      venuePhotoFiles.put(photoPath(id, photoId, size), files[size], "image/webp"),
    ),
  );
  try {
    const existing = await db.transaction(async (tx) => {
      const had = await lockPhotos(tx, ownerId, id);
      if (had.includes(photoId)) return true; // the same photo, sent twice at once
      if (had.length >= PHOTO_CAP) throw new VenueError("PHOTO_LIMIT");
      await save(tx, id, [...had, photoId]);
      return false;
    });
    return { photo, existing };
  } catch (err) {
    // Only after our own refusal is it sure that the listing doesn't point to them.
    if (isVenueError(err)) await discardPhotos(id, [photoId]);
    throw err;
  }
}

// Keeps these photos, in this order, and deletes the others. One that is gone already, removed
// on another device, is left out.
export async function arrangeVenuePhotos(
  ownerId: string,
  id: string,
  photoIds: string[],
): Promise<VenuePhoto[]> {
  const { kept, removed } = await db.transaction(async (tx) => {
    const had = await lockPhotos(tx, ownerId, id);
    const kept = photoIds.filter((photoId) => had.includes(photoId));
    if (kept.join() !== had.join()) await save(tx, id, kept);
    return { kept, removed: had.filter((photoId) => !kept.includes(photoId)) };
  });
  await discardPhotos(id, removed);
  return kept.map((photoId) => photoUrls(id, photoId));
}

// A photo that a live venue has now.
export async function readVenuePhoto(
  id: string,
  photoId: string,
  size: PhotoSize,
): Promise<Uint8Array> {
  const [venue] = await db
    .select({ id: venues.id })
    .from(venues)
    .where(
      and(eq(venues.id, id), arrayContains(venues.photoIds, [photoId]), isNull(venues.deletedAt)),
    );
  if (!venue) throw new VenueError("NOT_FOUND");
  const file = (wanted: PhotoSize) => venuePhotoFiles.get(photoPath(id, photoId, wanted));
  // Photos from before 2026-12-29 have no wide file.
  const bytes = (await file(size)) ?? (size === "wide" ? await file("page") : null);
  if (!bytes) throw new VenueError("NOT_FOUND");
  return bytes;
}
