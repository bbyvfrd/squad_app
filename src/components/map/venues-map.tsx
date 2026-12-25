"use client";

import { VenueCard } from "@/components/venues/venue-card";
import type { Point } from "@/lib/map/point";
import type { VenueSummary } from "@/lib/venues/types";
import { PlacesMap } from "./places-map";

// The Venues tab as a map. A pin has the look of the venue's first sport, like its card.
export function VenuesMap({
  venues,
  ...rest
}: {
  venues: VenueSummary[];
  href: string;
  listHref: string;
  home: Point | null;
}) {
  return (
    <PlacesMap
      {...rest}
      screen="venues"
      label="Map of venues"
      items={venues}
      look={(v) => v.sports[0]}
      describe={([first, ...more]) => (more.length ? `${more.length + 1} venues` : first.name)}
      placeName={(v) => v.name}
      card={(v) => <VenueCard key={v.id} venue={v} href={`/app/venues/${v.id}`} create />}
    />
  );
}
