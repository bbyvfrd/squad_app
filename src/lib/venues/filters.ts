// src/lib/venues/filters.ts
// The Venues tab's filters, which live in the URL (venues spec §7). Pure: the page and the
// controls above it read the URL the same way.
import { sportParamSchema } from "@/lib/booking/schemas";
import type { SportKey } from "@/lib/booking/types";
import { listVenuesQuerySchema } from "./schemas";
import type { City } from "./types";

export type VenueFilterValues = { sport?: SportKey; city?: City; q?: string };

// Trimmed, or undefined when it is blank or can't be searched for.
export const searchText = (text: string | undefined): string | undefined =>
  listVenuesQuerySchema.shape.q.safeParse(text).data;

// An unknown or repeated value counts as no filter.
export function readVenueFilters(params: URLSearchParams, cities: City[]): VenueFilterValues {
  const one = (name: string) => {
    const values = params.getAll(name);
    return values.length === 1 ? values[0] : undefined;
  };
  const city = one("city");
  return {
    sport: sportParamSchema.safeParse(one("sport")).data,
    city: cities.find((c) => c.key === city),
    q: searchText(one("q")),
  };
}

export function venuesHref({
  sport,
  city,
  q,
  cursor,
}: VenueFilterValues & { cursor?: string }): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries({ sport, city: city?.key, q, cursor })) {
    if (value) query.set(name, value);
  }
  return query.size ? `/app/venues?${query}` : "/app/venues";
}
