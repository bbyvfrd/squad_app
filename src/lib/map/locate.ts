// src/lib/map/locate.ts
// Where the person is. Asked only when they tap for it, and it stays in the browser: nothing
// here sends it anywhere (maps spec, M5).
import type { Point } from "./point";

export type LocateResult = { point: Point; problem?: never } | { point?: never; problem: string };

export const LOCATION_OFF =
  "Location is off for this site. Turn it on in your browser settings, or move the map.";
export const NOT_FOUND = "We could not find where you are. Try again, or move the map.";

export function locate(): Promise<LocateResult> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve({ problem: NOT_FOUND });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ point: { lat: coords.latitude, lng: coords.longitude } }),
      (error) =>
        resolve({ problem: error.code === error.PERMISSION_DENIED ? LOCATION_OFF : NOT_FOUND }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}
