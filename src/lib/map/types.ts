// src/lib/map/types.ts
// What the screens know of a map. The libraries behind it are in google.ts and maplibre.ts only.
import type { Point } from "./point";
import type { MapTheme } from "./palette";

// What this installation can show (lib/places/setup.ts).
export type MapsSetup = {
  googleKey: string | null; // none: the free map
  search: boolean; // places and addresses, from Google Maps
};

export type View = { center: Point; zoom: number };

export type MapOptions = {
  view: View;
  theme: MapTheme;
  label: string; // names the map for a screen reader
  still?: boolean; // a picture of the place: it can't be moved
  onReady: () => void;
  onFail: () => void; // nothing of the map could be loaded
  onMove?: () => void; // after each movement, and once at the start
  onTap?: (point: Point) => void;
};

export interface MapHandle {
  view(): View;
  sees(point: Point): boolean; // in view, or just outside it
  go(view: Partial<View>): void;
  // Shows all of them, no closer than `maxZoom`. `jump`: at once, for the first view.
  fit(points: Point[], maxZoom: number, jump?: boolean): void;
  // So many pixels at the bottom are under something else. 0 when it is gone.
  cover(height: number): void;
  // Moves only as far as it takes to have the point clear of what covers the map.
  reveal(point: Point): void;
  zoomBy(step: number): void;
  setTheme(theme: MapTheme): void;
  // Keeps an element at a point. Returns how to take it away. The element's look and place in
  // the page are the library's until then.
  pin(element: HTMLElement, point: Point, anchor: "center" | "bottom"): () => void;
  destroy(): void;
}

// The device can't draw a map at all, so trying again won't help.
export class MapUnsupportedError extends Error {}

export const MAX_ZOOM = 18;
// Where a map starts when nothing says better. It is a starting view, not a limit.
export const WHOLE_COUNTRY: View = { center: { lat: 40.35, lng: 47.8 }, zoom: 5.6 };
