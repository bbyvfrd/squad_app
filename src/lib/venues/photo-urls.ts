// src/lib/venues/photo-urls.ts
import type { VenuePhoto } from "./types";

// A new photo has a new address, so a browser can keep each one for good.
export function photoUrls(venueId: string, photoId: string): VenuePhoto {
  const url = `/api/v1/venues/${venueId}/photo?v=${photoId}`;
  return { card: `${url}&size=card`, page: `${url}&size=page` };
}
