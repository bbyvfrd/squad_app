// src/lib/venues/photo-image.ts
// The two sizes of a venue's photo.
import "server-only";
import { encodePhoto, UnreadablePhoto } from "@/lib/storage/photo-image";
import { VenueError } from "./errors";
import type { PhotoSize } from "./types";

export async function photoFiles(bytes: Uint8Array): Promise<Record<PhotoSize, Uint8Array>> {
  try {
    return await encodePhoto(bytes, {
      card: { width: 400, height: 400, fit: "outside" },
      page: { width: 1600, height: 1600, fit: "inside" },
    });
  } catch (err) {
    throw err instanceof UnreadablePhoto ? new VenueError("PHOTO_INVALID") : err;
  }
}
