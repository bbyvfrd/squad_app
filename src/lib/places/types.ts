// src/lib/places/types.ts
// Real places and addresses, from Google Maps (place search spec). Pure: safe in server and
// browser code.
import type { Point } from "@/lib/map/point";
import type { City } from "@/lib/venues/types";

export const PLACE_ID_MAX = 500;
export const SEARCH_MIN = 3; // letters: fewer find everything and cost the same

// What a venue or a game keeps of a place on Google Maps: nothing but its id. Google doesn't
// allow saving its names and addresses. `ownSpot`: a person moved the pin, so the spot is theirs.
export type GooglePlace = { id: string; ownSpot: boolean };

// Where a game is when it isn't at a listed venue, as the forms hold it. The name is the
// organizer's, also when it started as Google's.
export type OwnPlace = {
  name: string;
  city: string | null; // a city key
  point: Point | null;
  googlePlace: GooglePlace | null;
};

// One answer of a search. To show, not to save.
export type PlaceHit = { id: string; name: string; area: string | null };

export type PlaceDetail = {
  id: string; // can differ from the one asked for: Google moves places
  address: string | null; // the street, without the city. To show, not to save
  point: Point;
  city: City | null; // the one of our cities it is in, or near
};
