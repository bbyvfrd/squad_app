// src/components/venues/venue-filters.tsx
"use client";

import { SportChips } from "@/components/booking/sport-chips";
import { SearchBox } from "@/components/search/search-box";
import { useTypedSearch } from "@/components/search/use-typed-search";
import { useFilterParams } from "@/components/ui/filter-scope";
import { readVenueFilters, venueParams, venuesHref } from "@/lib/venues/filters";
import type { City } from "@/lib/venues/types";
import { CityFilter } from "./city-filter";
import { VenuesFilterSheet } from "./venues-filter-sheet";

// The top of the Venues tab (VenuesTab in design/screens/venues, board 50): the city, the
// filter sheet, the search and the sports. They all live in the URL, so Back and a shared
// link keep them.
export function VenueFilters({ cities }: { cities: City[] }) {
  const filters = readVenueFilters(useFilterParams(), cities);
  const { root, box } = useTypedSearch({ path: "/app/venues", pages: ["cursor"] });

  return (
    <div ref={root}>
      <div className="v1-head">
        <h1>Venues</h1>
        <div className="gm-tools">
          {/* no cities = they could not be read */}
          {cities.length > 0 && (
            <CityFilter
              cities={cities}
              current={filters.city}
              hrefFor={(city) => venuesHref({ ...filters, city })}
            />
          )}
          <VenuesFilterSheet filters={filters} />
        </div>
      </div>
      <SearchBox {...box} label="Search venues" placeholder="Search by name or address" />
      <SportChips active={filters.sport} basePath="/app/venues" keep={venueParams(filters)} />
    </div>
  );
}
