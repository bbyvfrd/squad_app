// src/lib/venues/photo-image.ts
// Turns an uploaded photo into the files the app shows. Every photo is encoded again, so what
// is stored is only pixels: no location or other camera data, and nothing hidden in the file.
import "server-only";
import sharp from "sharp";
import { VenueError } from "./errors";
import type { PhotoSize } from "./types";

const MAX_PIXELS = 50_000_000;

const starts = (bytes: Uint8Array, text: string, at = 0) =>
  [...text].every((c, i) => bytes[at + i] === c.charCodeAt(0));

// By the first bytes, before any decoder sees the file.
function isPhoto(bytes: Uint8Array): boolean {
  return (
    starts(bytes, "\xff\xd8\xff") || // JPEG
    starts(bytes, "\x89PNG\r\n\x1a\n") ||
    (starts(bytes, "RIFF") && starts(bytes, "WEBP", 8))
  );
}

export async function photoFiles(bytes: Uint8Array): Promise<Record<PhotoSize, Uint8Array>> {
  if (!isPhoto(bytes)) throw new VenueError("PHOTO_INVALID");
  // Upright first: the turn is camera data too, and it isn't kept.
  const photo = sharp(bytes, { limitInputPixels: MAX_PIXELS, autoOrient: true });
  const sized = (edge: number, fit: "inside" | "outside") =>
    photo
      .clone()
      .resize(edge, edge, { fit, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  try {
    const [card, page] = await Promise.all([sized(400, "outside"), sized(1600, "inside")]);
    return { card, page };
  } catch {
    throw new VenueError("PHOTO_INVALID"); // cut short, damaged or far too large
  }
}
