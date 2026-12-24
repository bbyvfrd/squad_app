// src/lib/ui/crop.ts
// Which square of a photo is shown while someone fits it into a circle. Pure.
export type Size = { width: number; height: number };
// `x` and `y` are the point of the photo in the middle of the square, 0 to 1 each way.
export type Crop = { zoom: number; x: number; y: number };

export const ZOOM_MAX = 4; // 1 shows as much as fits

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// The side of the square, in the photo's pixels.
export const sideOf = ({ width, height }: Size, zoom: number): number =>
  Math.min(width, height) / zoom;

// Keeps the square inside the photo.
export function fit(photo: Size, { zoom, x, y }: Crop): Crop {
  const z = clamp(zoom, 1, ZOOM_MAX);
  const halfX = sideOf(photo, z) / photo.width / 2;
  const halfY = sideOf(photo, z) / photo.height / 2;
  return { zoom: z, x: clamp(x, halfX, 1 - halfX), y: clamp(y, halfY, 1 - halfY) };
}

// A face is above the middle of most portraits.
export const startOf = (photo: Size): Crop => fit(photo, { zoom: 1, x: 0.5, y: 0.4 });

// Moves the photo with a finger. `dx` and `dy` are in sides of the square on screen.
export function drag(photo: Size, crop: Crop, dx: number, dy: number): Crop {
  const side = sideOf(photo, crop.zoom);
  return fit(photo, {
    ...crop,
    x: crop.x - (dx * side) / photo.width,
    y: crop.y - (dy * side) / photo.height,
  });
}
