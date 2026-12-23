// src/components/venues/city-filter.tsx
"use client";

import { useState } from "react";
import { FilterLink } from "@/components/ui/filter-scope";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/ui/cn";
import type { City } from "@/lib/venues/types";

// Port of the city button and CitySheet (design/screens/venues, boards 50 and 51). The
// cities are links, like the sport chips: the filter lives in the URL. Games and Venues
// share it.
export function CityFilter({
  cities,
  current,
  hrefFor,
}: {
  cities: City[];
  current?: City; // none = all cities
  hrefFor: (city?: City) => string; // the list in that city, its other filters kept
}) {
  const [open, setOpen] = useState(false);
  const name = current?.name ?? "All cities";

  const option = (label: string, city?: City) => {
    const chosen = city?.key === current?.key;
    return (
      <FilterLink
        key={label}
        href={hrefFor(city)}
        className={cn("vv-cityopt", !city && "is-wide", chosen && "is-sel")}
        aria-current={chosen ? "page" : undefined}
        onClick={() => setOpen(false)}
      >
        {label}
        {chosen && <Icon name="check" size={20} />}
      </FilterLink>
    );
  };

  return (
    <>
      <button
        type="button"
        className="vv-city"
        aria-label={`City: ${name}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="location_on" size={16} />
        <span className="truncate">{name}</span>
        <Icon name="expand_more" size={16} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="City">
        <div className="vv-cities">
          {option("All cities")}
          {cities.map((city) => option(city.name, city))}
        </div>
      </Sheet>
    </>
  );
}
