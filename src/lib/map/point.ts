// src/lib/map/point.ts
// An exact spot on the map (maps spec). Pure: safe in server and browser code.
import { z } from "zod";

export type Point = { lat: number; lng: number };

// Six decimals are about 10 cm. The rest is noise from the map.
const degrees = (max: number) =>
  z
    .number()
    .min(-max)
    .max(max)
    .transform((v) => Math.round(v * 1e6) / 1e6);

export const pointSchema = z.object({ lat: degrees(90), lng: degrees(180) });

export const optionalPoint = pointSchema.nullish().transform((v) => v ?? null);

// The two columns as one value, and back. The database keeps both or neither.
export const toPoint = (row: { lat: number | null; lng: number | null }): Point | null =>
  row.lat === null || row.lng === null ? null : { lat: row.lat, lng: row.lng };

export const pointColumns = (point: Point | null) => ({
  lat: point?.lat ?? null,
  lng: point?.lng ?? null,
});

const RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

// In a straight line.
export function distanceKm(a: Point, b: Point): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// "350 m", "1.2 km", "14 km"
export function formatDistance(km: number): string {
  if (km < 0.995) return `${Math.max(10, Math.round(km * 100) * 10)} m`;
  return km < 9.95 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}
