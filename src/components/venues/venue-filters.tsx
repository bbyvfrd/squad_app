// src/components/venues/venue-filters.tsx
"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, use } from "react";
import { SportChips } from "@/components/booking/sport-chips";
import { SearchBox } from "@/components/search/search-box";
import { useTypedSearch } from "@/components/search/use-typed-search";
import { Skeleton } from "@/components/ui/skeleton";
import { readVenueFilters, venuesHref } from "@/lib/venues/filters";
import type { City } from "@/lib/venues/types";
import { CityFilter } from "./city-filter";

// The top of the Venues tab (VenuesTab in design/screens/venues, board 50): the city, the
// search and the sports. All three live in the URL, so Back and a shared link keep them.
// Only the city button waits for the cities, so the rest never starts over when they come.
export function VenueFilters({ cities }: { cities: Promise<City[]> }) {
  const params = useSearchParams();
  const filters = readVenueFilters(params, []); // sport and search; a city needs the list
  const cityKeys = params.getAll("city");
  const { root, box } = useTypedSearch({ path: "/app/venues", pages: ["cursor"] });

  return (
    <div ref={root}>
      <div className="v1-head">
        <h1>Venues</h1>
        <Suspense fallback={<Skeleton style={{ width: 128, height: 44, borderRadius: 99 }} />}>
          <LoadedCityFilter cities={cities} />
        </Suspense>
      </div>
      <SearchBox {...box} label="Search venues" placeholder="Search by name or address" />
      <SportChips
        active={filters.sport}
        basePath="/app/venues"
        keep={{ city: cityKeys.length === 1 ? cityKeys[0] : undefined, q: filters.q }}
      />
    </div>
  );
}

function LoadedCityFilter({ cities }: { cities: Promise<City[]> }) {
  const params = useSearchParams();
  const list = use(cities);
  if (list.length === 0) return null; // they could not be read
  const filters = readVenueFilters(params, list);
  return (
    <CityFilter
      cities={list}
      current={filters.city}
      hrefFor={(city) => venuesHref({ ...filters, city })}
    />
  );
}
