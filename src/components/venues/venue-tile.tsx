import { Link } from "@/components/ui/link";
import { SportCover } from "@/components/ui/sport-chip";
import { sportShortLabel } from "@/lib/ui/mappings";
import type { VenueSummary } from "@/lib/venues/types";

// A venue in Home's sideways row: hm-vcard on the older Home board. The whole tile is one
// link. `city` is shown only while the row mixes cities.
export function VenueTile({ venue, city }: { venue: VenueSummary; city?: boolean }) {
  return (
    <Link href={`/app/venues/${venue.id}`} className="hm-vcard">
      <SportCover sport={venue.sports[0]} className="hm-vc-img" />
      <span className="hm-vc-body">
        <span className="hm-vc-name">{venue.name}</span>
        <span className="hm-vc-meta">{venue.sports.map(sportShortLabel).join(", ")}</span>
        {city && <span className="hm-vc-meta">{venue.city.name}</span>}
      </span>
    </Link>
  );
}
