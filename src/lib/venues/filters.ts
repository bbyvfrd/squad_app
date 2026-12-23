// src/lib/venues/filters.ts
// The Venues tab's filters, which live in the URL (venues spec §7). Pure: the page and the
// controls above it read the URL the same way.
import { sportParamSchema } from "@/lib/booking/schemas";
import type { SportKey } from "@/lib/booking/types";
import { listHref, oneParam } from "@/lib/ui/list-url";
import { listVenuesQuerySchema } from "./schemas";
import type { City } from "./types";

export type VenueFilterValues = { sport?: SportKey; city?: City; q?: string };

// Trimmed, or undefined when it is blank or can't be searched for.
export const searchText = (text: string | undefined): string | undefined =>
  listVenuesQuerySchema.shape.q.safeParse(text).data;

// An unknown or repeated value counts as no filter.
export function readVenueFilters(params: URLSearchParams, cities: City[]): VenueFilterValues {
  const city = oneParam(params, "city");
  return {
    sport: sportParamSchema.safeParse(oneParam(params, "sport")).data,
    city: cities.find((c) => c.key === city),
    q: searchText(oneParam(params, "q")),
  };
}

export const venuesHref = ({
  sport,
  city,
  q,
  cursor,
}: VenueFilterValues & { cursor?: string }): string =>
  listHref("/app/venues", { sport, city: city?.key, q, cursor });
