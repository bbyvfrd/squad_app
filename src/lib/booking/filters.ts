// src/lib/booking/filters.ts
// The Games list's filters, which live in the URL (discovery spec, "Filters in the
// address"). Pure: the page and the controls above the list read the URL the same way.
import { listHref, oneParam } from "@/lib/ui/list-url";
import type { City } from "@/lib/venues/types";
import { sportParamSchema, type GameFilters } from "./schemas";
import { bakuDays } from "./time";
import type { SportKey } from "./types";

export type GameFilterValues = {
  sport?: SportKey;
  city?: City;
  day?: string; // YYYY-MM-DD in Baku, one of the slider's
};

// An unknown, repeated or out of range value counts as no filter. `now` decides which days
// the slider holds.
export function readGameFilters(
  params: URLSearchParams,
  cities: City[],
  now: string,
): GameFilterValues {
  const city = oneParam(params, "city");
  const day = oneParam(params, "day");
  return {
    sport: sportParamSchema.safeParse(oneParam(params, "sport")).data,
    city: cities.find((c) => c.key === city),
    day: bakuDays(new Date(now)).find((d) => d === day),
  };
}

// The same filters as the reads and the API take them.
export const toGameQuery = ({ city, ...rest }: GameFilterValues): GameFilters => ({
  ...rest,
  city: city?.key,
});

export const gamesHref = ({
  sport,
  city,
  day,
  cursor,
}: GameFilterValues & { cursor?: string }): string =>
  listHref("/app/games", { sport, city: city?.key, day, cursor });
