// src/lib/booking/filters.ts
// The Games list's filters, which live in the URL (discovery spec, "Filters in the
// address"). Pure: the page and the controls above the list read the URL the same way.
import { listHref, oneParam } from "@/lib/ui/list-url";
import type { City } from "@/lib/venues/types";
import { gameFiltersSchema, type GameFilters } from "./schemas";
import { bakuDays } from "./time";
import type { SkillLevel, SportKey, TimeOfDay } from "./types";

// What the filter sheet holds. An empty list is no filter.
export type SheetFilterValues = {
  time?: TimeOfDay[];
  level?: SkillLevel[]; // games for all levels are always among them
  spots?: true; // has spots left
};
export type GameFilterValues = SheetFilterValues & {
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
  const { sport, time, level, spots } = gameFiltersSchema.shape;
  return {
    sport: sport.safeParse(oneParam(params, "sport")).data,
    city: cities.find((c) => c.key === city),
    day: bakuDays(new Date(now)).find((d) => d === day),
    time: time.safeParse(oneParam(params, "time")).data,
    level: level.safeParse(oneParam(params, "level")).data,
    spots: spots.safeParse(oneParam(params, "spots")).data,
  };
}

// The same filters as the reads and the API take them.
export const toGameQuery = ({ city, ...rest }: GameFilterValues): GameFilters => ({
  ...rest,
  city: city?.key,
});

// The same filters as an address holds them.
export const gameParams = ({ sport, city, day, time, level, spots }: GameFilterValues) => ({
  sport,
  city: city?.key,
  day,
  time: time?.join(","),
  level: level?.join(","),
  spots: spots && "1",
});

export const gamesHref = ({ cursor, ...filters }: GameFilterValues & { cursor?: string }): string =>
  listHref("/app/games", { ...gameParams(filters), cursor });

export const gameCountsPath = (filters: GameFilterValues): string =>
  listHref("/api/v1/games/counts", gameParams(filters));

export const sheetFilters = ({ time, level, spots }: GameFilterValues): SheetFilterValues => ({
  time,
  level,
  spots,
});

// How many groups of the sheet are on, whatever is chosen in them.
export const sheetFiltersOn = ({ time, level, spots }: SheetFilterValues): number =>
  [time?.length, level?.length, spots].filter(Boolean).length;
