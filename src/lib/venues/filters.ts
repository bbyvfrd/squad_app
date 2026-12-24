// src/lib/venues/filters.ts
// The Venues tab's filters, which live in the URL (venues spec §7, and the discovery spec,
// "Filters in the address"). Pure: the page and the controls above it read the URL the same
// way.
import type { SportKey } from "@/lib/booking/types";
import { listHref, oneParam, readView, type ListView } from "@/lib/ui/list-url";
import { listVenuesQuerySchema, type VenueFilters } from "./schemas";
import type { City, PriceUnit } from "./types";

// What the filter sheet holds.
export type SheetFilterValues = {
  unit?: PriceUnit; // only venues priced this way
  maxPrice?: number; // in that unit. None = any price
  games?: true; // has upcoming games
  sort?: "price"; // lowest first. None = A to Z
};
export type VenueFilterValues = SheetFilterValues & {
  sport?: SportKey;
  city?: City;
  q?: string;
  view?: ListView; // not a filter: it hides nothing, but the filters keep it
};

// An unknown, repeated or out of range value counts as no filter.
export function readVenueFilters(params: URLSearchParams, cities: City[]): VenueFilterValues {
  const city = oneParam(params, "city");
  const { sport, q, unit, maxPrice, games, sort } = listVenuesQuerySchema.shape;
  const priced = unit.safeParse(oneParam(params, "unit")).data;
  return {
    sport: sport.safeParse(oneParam(params, "sport")).data,
    city: cities.find((c) => c.key === city),
    q: q.safeParse(oneParam(params, "q")).data,
    unit: priced,
    maxPrice: priced && maxPrice.safeParse(oneParam(params, "maxPrice")).data,
    games: games.safeParse(oneParam(params, "games")).data,
    sort: sort.safeParse(oneParam(params, "sort")).data === "price" ? "price" : undefined,
    view: readView(params),
  };
}

// The same filters as the reads and the API take them. The order isn't one: it hides nothing.
export const toVenueQuery = ({ sport, city, q, unit, maxPrice, games }: VenueFilterValues) =>
  ({ sport, city: city?.key, q, unit, maxPrice, games }) satisfies VenueFilters;

// The same filters as an address holds them.
export const venueParams = ({ sort, view, ...filters }: VenueFilterValues) => {
  const { maxPrice, games, ...rest } = toVenueQuery(filters);
  return { ...rest, maxPrice: maxPrice?.toString(), games: games && "1", sort, view };
};

export const venuesHref = ({
  cursor,
  ...filters
}: VenueFilterValues & { cursor?: string }): string =>
  listHref("/app/venues", { ...venueParams(filters), cursor });

export const venueCountPath = (filters: VenueFilterValues): string =>
  listHref("/api/v1/venues/count", venueParams({ ...filters, sort: undefined, view: undefined }));

export const sheetFilters = ({
  unit,
  maxPrice,
  games,
  sort,
}: VenueFilterValues): SheetFilterValues => ({ unit, maxPrice, games, sort });

// How many groups of the sheet are on. The order isn't counted.
export const sheetFiltersOn = ({ unit, games }: SheetFilterValues): number =>
  [unit, games].filter(Boolean).length;
