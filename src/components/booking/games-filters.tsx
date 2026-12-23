"use client";

import { useFilterParams } from "@/components/ui/filter-scope";
import { CityFilter } from "@/components/venues/city-filter";
import { gamesHref, readGameFilters } from "@/lib/booking/filters";
import type { GameCounts } from "@/lib/booking/types";
import type { City } from "@/lib/venues/types";
import { DaySlider } from "./day-slider";
import { SportChips } from "./sport-chips";

// The top of Games: the title, the city, the sports and the days. Every filter lives in the
// URL.
export function GamesFilters({
  cities,
  days,
  now,
}: {
  cities: City[];
  days: GameCounts["days"];
  now: string; // the server's render time, ISO 8601
}) {
  const filters = readGameFilters(useFilterParams(), cities, now);
  return (
    <>
      <div className="v1-head">
        <h1>Games</h1>
        <div className="gm-tools">
          <CityFilter
            cities={cities}
            current={filters.city}
            hrefFor={(city) => gamesHref({ ...filters, city })}
          />
        </div>
      </div>
      <SportChips active={filters.sport} keep={{ city: filters.city?.key, day: filters.day }} />
      <DaySlider
        days={days}
        chosen={filters.day}
        now={now}
        hrefFor={(day) => gamesHref({ ...filters, day })}
      />
    </>
  );
}
