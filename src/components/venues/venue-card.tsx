// src/components/venues/venue-card.tsx
import { Link } from "@/components/ui/link";
import { SportCover } from "@/components/ui/sport-chip";
import { sportLabel } from "@/lib/ui/mappings";
import { venuePlace } from "@/lib/venues/format";
import type { VenueSummary } from "@/lib/venues/types";

const SPORTS_SHOWN = 3;

// Port of CardInner (design/screens/venues/screens-venues-v1.jsx, boards 50 and 62). With
// `href` the whole card is one link, so nothing inside it may be interactive.
export function VenueCard({ venue, href }: { venue: VenueSummary; href?: string }) {
  const { name, sports, price } = venue;
  const more = sports.length - SPORTS_SHOWN;
  const inner = (
    <>
      <SportCover sport={sports[0]} className="vv-cover" />
      <span className="vv-body">
        <span className="vv-name">{name}</span>
        <span className="vv-addr">{venuePlace(venue)}</span>
        <span className="vv-sports">
          {sports.slice(0, SPORTS_SHOWN).map(sportLabel).join(", ")}
          {more > 0 && ` +${more}`}
        </span>
        <VenuePrice price={price} />
      </span>
    </>
  );
  if (!href) return <div className="vv-card">{inner}</div>;
  return (
    <Link href={href} className="vv-card">
      {inner}
    </Link>
  );
}

export function VenuePrice({ price }: { price: VenueSummary["price"] }) {
  if (!price) return null;
  return (
    <span className="vv-price">
      From <b>{price.amount} ₼</b> / {price.unit}
    </span>
  );
}
