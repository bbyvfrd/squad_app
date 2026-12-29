// src/lib/places/places.ts
// Place search for signed-in people (place search spec). Google's answers are handed on and never
// saved. `profileId` MUST come from the verified session.
import "server-only";
import { takeAttempt } from "@/lib/auth/limits";
import { config } from "@/lib/config";
import { listCities } from "@/lib/venues/reads";
import { cityOf, streetOf } from "./city";
import { PlaceError } from "./errors";
import { autocomplete, details } from "./google";
import type { PlaceSearch } from "./schemas";
import type { PlaceDetail, PlaceHit } from "./types";

// Google's places may not be shown on another map, so the search needs its map too.
export const hasPlaceSearch = (): boolean =>
  !!config.googlePlacesKey && !!config.googleMapsBrowserKey;

// Every question costs a part of the monthly allowance, so nobody can use it up alone.
export async function searchPlaces(profileId: string, q: PlaceSearch): Promise<PlaceHit[]> {
  if (!hasPlaceSearch()) throw new PlaceError("PLACES_OFF");
  await takeAttempt("placeSearch", profileId);
  return autocomplete(q);
}

export async function getPlace(
  profileId: string,
  id: string,
  session?: string,
): Promise<PlaceDetail> {
  if (!hasPlaceSearch()) throw new PlaceError("PLACES_OFF");
  await takeAttempt("placeDetails", profileId);
  const [found, cities] = await Promise.all([details(id, session), listCities()]);
  const city = cityOf(found.parts, found.point, cities);
  return {
    id: found.id,
    address: streetOf(found.address, found.parts, city),
    point: found.point,
    city,
  };
}
