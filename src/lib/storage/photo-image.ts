// src/lib/storage/photo-image.ts
// Turns an uploaded photo into the files the app shows. Every photo is encoded again, so what
// is stored is only pixels: no location or other camera data, and nothing hidden in the file.
import "server-only";
import sharp, { type ResizeOptions } from "sharp";

const MAX_PIXELS = 50_000_000;

// No photo, or cut short, damaged or far too large. Each caller answers in its own words.
export class UnreadablePhoto extends Error {}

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

// One WebP file for each size. Never larger than the photo that came in.
export async function encodePhoto<Size extends string>(
  bytes: Uint8Array,
  sizes: Record<Size, ResizeOptions>,
): Promise<Record<Size, Uint8Array>> {
  if (!isPhoto(bytes)) throw new UnreadablePhoto();
  // Upright first: the turn is camera data too, and it isn't kept.
  const photo = sharp(bytes, { limitInputPixels: MAX_PIXELS, autoOrient: true });
  try {
    const files = await Promise.all(
      Object.entries<ResizeOptions>(sizes).map(async ([size, options]) => {
        const resized = photo.clone().resize({ withoutEnlargement: true, ...options });
        return [size, await resized.webp({ quality: 80 }).toBuffer()] as const;
      }),
    );
    return Object.fromEntries<Uint8Array>(files) as Record<Size, Uint8Array>;
  } catch {
    throw new UnreadablePhoto();
  }
}
