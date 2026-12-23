// src/components/venues/city-filter.tsx
"use client";

import { Link } from "@/components/ui/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/ui/cn";
import { venuesHref, type VenueFilterValues } from "@/lib/venues/filters";
import type { City } from "@/lib/venues/types";

// Port of the city button and CitySheet (design/screens/venues, boards 50 and 51). The
// cities are links, like the sport chips: the filter lives in the URL.
export function CityFilter({ cities, filters }: { cities: City[]; filters: VenueFilterValues }) {
  const [open, setOpen] = useState(false);
  const name = filters.city?.name ?? "All cities";

  const option = (label: string, city?: City) => {
    const current = city?.key === filters.city?.key;
    return (
      <Link
        key={label}
        href={venuesHref({ ...filters, city })}
        className={cn("vv-cityopt", !city && "is-wide", current && "is-sel")}
        aria-current={current ? "page" : undefined}
        onClick={() => setOpen(false)}
      >
        {label}
        {current && <Icon name="check" size={20} />}
      </Link>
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
        {name}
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
