// src/lib/map/load.ts
// Fetches the map library when a map is first shown: Google's with a key, or else the free one.
// Browser only.
import type { MapHandle, MapOptions } from "./types";

type Library = { createMap(container: HTMLElement, options: MapOptions): MapHandle };

export async function loadMap(googleKey: string | null): Promise<Library> {
  if (!googleKey) return import("./maplibre");
  const google = await import("./google");
  await google.loadGoogle(googleKey);
  return google;
}
