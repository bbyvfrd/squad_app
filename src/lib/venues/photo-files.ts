// src/lib/venues/photo-files.ts
// Where a venue's photo is kept: one folder per venue, one file per size.
import "server-only";
import { venuePhotoFiles } from "@/lib/storage";
import { PHOTO_SIZES, type PhotoSize } from "./types";

export const photoPath = (venueId: string, photoId: string, size: PhotoSize) =>
  `${venueId}/${photoId}-${size}.webp`;

// Best effort: no listing points to these files any more, so a failure leaves clutter in a
// private bucket and must not fail what the owner did.
export async function discardPhoto(venueId: string, photoId: string): Promise<void> {
  try {
    await venuePhotoFiles.remove(PHOTO_SIZES.map((size) => photoPath(venueId, photoId, size)));
  } catch {
    console.warn(JSON.stringify({ event: "venue_photo_cleanup_failed", venueId, photoId }));
  }
}
