"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { FilterButton, FilterGroup, FilterSheet } from "@/components/ui/filter-sheet";
import { Range } from "@/components/ui/range";
import {
  sheetFilters,
  sheetFiltersOn,
  venueCountPath,
  venuesHref,
  type SheetFilterValues,
  type VenueFilterValues,
} from "@/lib/venues/filters";
import { MAX_PRICE, PRICE_UNITS } from "@/lib/venues/types";

// Every filter of Venues that has no place above the list, and its order: the button and
// its sheet.
export function VenuesFilterSheet({ filters }: { filters: VenueFilterValues }) {
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<SheetFilterValues>({});
  const { unit, maxPrice, games, sort } = choices;
  const asked = { ...filters, ...sheetFilters(choices) };
  const price = `${maxPrice ? `Up to ${maxPrice} ₼` : "Any price"}${unit ? ` per ${unit}` : ""}`;

  return (
    <>
      <FilterButton
        on={sheetFiltersOn(filters)}
        onClick={() => {
          setChoices(sheetFilters(filters));
          setOpen(true);
        }}
      />
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        onReset={() => setChoices({})}
        href={venuesHref(asked)}
        countPath={venueCountPath(asked)}
        noun={{ one: "venue", many: "venues" }}
      >
        <FilterGroup title="Price" hint="Choosing one hides venues without a price.">
          {PRICE_UNITS.map((u) => (
            <Chip
              key={u}
              active={unit === u}
              onClick={() =>
                setChoices(
                  unit === u
                    ? { ...choices, unit: undefined, maxPrice: undefined }
                    : { ...choices, unit: u },
                )
              }
            >
              Per {u}
            </Chip>
          ))}
          <div className="vv-maxprice">
            {/* the slider says the same */}
            <span className="vv-maxprice-value" aria-hidden>
              {price}
            </span>
            <Range
              label="Highest price"
              value={maxPrice ?? MAX_PRICE.to}
              valueText={price}
              min={MAX_PRICE.from}
              max={MAX_PRICE.to}
              step={MAX_PRICE.step}
              disabled={!unit} // the two kinds of price don't compare
              onChange={(value) =>
                setChoices({ ...choices, maxPrice: value < MAX_PRICE.to ? value : undefined })
              }
            />
            <span className="vv-maxprice-ends" aria-hidden>
              <span>{MAX_PRICE.from} ₼</span>
              <span>Any price</span>
            </span>
          </div>
        </FilterGroup>
        <FilterGroup title="Games">
          <Chip
            active={!!games}
            onClick={() => setChoices({ ...choices, games: games ? undefined : true })}
          >
            Has upcoming games
          </Chip>
        </FilterGroup>
        <FilterGroup title="Order">
          <Chip active={!sort} onClick={() => setChoices({ ...choices, sort: undefined })}>
            A to Z
          </Chip>
          <Chip active={sort === "price"} onClick={() => setChoices({ ...choices, sort: "price" })}>
            Lowest price
          </Chip>
        </FilterGroup>
      </FilterSheet>
    </>
  );
}
