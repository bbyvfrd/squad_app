// src/components/venues/venue-filters.tsx
"use client";

import { useSearchParams } from "next/navigation";
import { SportChips } from "@/components/booking/sport-chips";
import { SearchBox } from "@/components/search/search-box";
import { useTypedSearch } from "@/components/search/use-typed-search";
import { readVenueFilters, venuesHref } from "@/lib/venues/filters";
import type { City } from "@/lib/venues/types";
import { CityFilter } from "./city-filter";

// The top of the Venues tab (VenuesTab in design/screens/venues, board 50): the city, the
// search and the sports. All three live in the URL, so Back and a shared link keep them.
export function VenueFilters({ cities }: { cities: City[] }) {
  const filters = readVenueFilters(useSearchParams(), cities);
  const { root, box } = useTypedSearch({ path: "/app/venues", pages: ["cursor"] });

  return (
    <div ref={root}>
      <div className="v1-head">
        <h1>Venues</h1>
        {/* no cities = they could not be read */}
        {cities.length > 0 && (
          <CityFilter
            cities={cities}
            current={filters.city}
            hrefFor={(city) => venuesHref({ ...filters, city })}
          />
        )}
      </div>
      <SearchBox {...box} label="Search venues" placeholder="Search by name or address" />
      <SportChips
        active={filters.sport}
        basePath="/app/venues"
        keep={{ city: filters.city?.key, q: filters.q }}
      />
    </div>
  );
}
