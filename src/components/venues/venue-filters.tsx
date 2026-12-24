// src/components/venues/venue-filters.tsx
"use client";

import { Suspense, use } from "react";
import { SportChips } from "@/components/booking/sport-chips";
import { SearchBox } from "@/components/search/search-box";
import { useTypedSearch } from "@/components/search/use-typed-search";
import { useFilterParams } from "@/components/ui/filter-scope";
import { Skeleton } from "@/components/ui/skeleton";
import { readVenueFilters, venueParams, venuesHref } from "@/lib/venues/filters";
import type { City } from "@/lib/venues/types";
import { CityFilter } from "./city-filter";
import { VenuesFilterSheet } from "./venues-filter-sheet";

// The top of the Venues tab (VenuesTab in design/screens/venues, board 50): the city, the
// filter sheet, the search and the sports. They all live in the URL, so Back and a shared
// link keep them. Only the two buttons beside the title wait for the cities, so the search
// box never starts over when they come.
export function VenueFilters({ cities }: { cities: Promise<City[]> }) {
  const params = useFilterParams();
  // The chips keep the address's city without knowing it. The page ignores an unknown one.
  const unchecked = params.getAll("city").map((key) => ({ key, name: key }));
  const filters = readVenueFilters(params, unchecked);
  const { root, box } = useTypedSearch({ path: "/app/venues", pages: ["cursor"] });

  return (
    <div ref={root}>
      <div className="v1-head">
        <h1>Venues</h1>
        <div className="gm-tools">
          <Suspense
            fallback={
              <>
                <Skeleton style={{ width: 128, height: 44, borderRadius: 99 }} />
                <Skeleton style={{ width: 44, height: 44, borderRadius: 99 }} />
              </>
            }
          >
            <Tools cities={cities} />
          </Suspense>
        </div>
      </div>
      <SearchBox {...box} label="Search venues" placeholder="Search by name or address" />
      <SportChips active={filters.sport} basePath="/app/venues" keep={venueParams(filters)} />
    </div>
  );
}

// The sheet waits too: it counts what its filters leave, and the city is one of them.
function Tools({ cities }: { cities: Promise<City[]> }) {
  const params = useFilterParams();
  const list = use(cities);
  const filters = readVenueFilters(params, list);
  return (
    <>
      {/* no cities = they could not be read */}
      {list.length > 0 && (
        <CityFilter
          cities={list}
          current={filters.city}
          hrefFor={(city) => venuesHref({ ...filters, city })}
        />
      )}
      <VenuesFilterSheet filters={filters} />
    </>
  );
}
