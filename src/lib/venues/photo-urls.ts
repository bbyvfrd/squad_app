// src/lib/venues/photo-urls.ts
import type { VenuePhoto } from "./types";

// What an address shows never changes, so a browser can keep each one for good.
export function photoUrls(venueId: string, id: string): VenuePhoto {
  const url = `/api/v1/venues/${venueId}/photos/${id}`;
  return { id, card: `${url}?size=card`, wide: `${url}?size=wide`, page: `${url}?size=page` };
}
