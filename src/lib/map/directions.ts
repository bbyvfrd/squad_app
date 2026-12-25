// src/lib/map/directions.ts
// Links that open a place in the map app of the player's choice (maps spec, M7). Each one
// opens the app when it is installed, and its website when not. Pure.
import type { Point } from "./point";

export type MapLink = { app: string; href: string };

// The way to an exact spot. `placeId`: when the spot is a place on Google Maps, which then shows
// its name and address too.
export function directionLinks({ lat, lng }: Point, placeId?: string): MapLink[] {
  const at = `${lat},${lng}`;
  return [
    link("Google Maps", "https://www.google.com/maps/dir/", {
      api: "1",
      destination: at,
      ...(placeId && { destination_place_id: placeId }),
    }),
    link("Waze", "https://waze.com/ul", { ll: at, navigate: "yes" }),
    link("Apple Maps", "https://maps.apple.com/", { daddr: at }),
  ];
}

// A place whose spot is not known: the app searches for its words.
export function searchLinks(place: string, placeId?: string): MapLink[] {
  return [
    link("Google Maps", "https://www.google.com/maps/search/", {
      api: "1",
      query: place,
      ...(placeId && { query_place_id: placeId }),
    }),
    link("Waze", "https://waze.com/ul", { q: place }),
    link("Apple Maps", "https://maps.apple.com/", { q: place }),
  ];
}

const link = (app: string, path: string, query: Record<string, string>): MapLink => ({
  app,
  href: `${path}?${new URLSearchParams(query)}`,
});
