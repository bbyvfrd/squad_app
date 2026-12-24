// src/lib/profile/photo-files.ts
// Where a person's photo is kept: one folder per person, one file per size.
import "server-only";
import { profilePhotoFiles } from "@/lib/storage";
import { PHOTO_SIZES, type PhotoSize } from "./avatars";

export const photoPath = (profileId: string, photoId: string, size: PhotoSize) =>
  `${profileId}/${photoId}-${size}.webp`;

// Best effort: no profile points to these files any more, so a failure leaves clutter in a
// private bucket and must not fail what the person did.
export async function discardPhoto(profileId: string, photoId: string): Promise<void> {
  try {
    await profilePhotoFiles.remove(PHOTO_SIZES.map((size) => photoPath(profileId, photoId, size)));
  } catch {
    console.warn(JSON.stringify({ event: "profile_photo_cleanup_failed", profileId, photoId }));
  }
}
