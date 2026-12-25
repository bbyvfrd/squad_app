// src/components/venues/venue-card.tsx
import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { sportLabel } from "@/lib/ui/mappings";
import { venuePlace } from "@/lib/venues/format";
import type { VenueSummary } from "@/lib/venues/types";
import { VenueCover } from "./venue-cover";

const SPORTS_SHOWN = 3;

// Port of CardInner (design/screens/venues/screens-venues-v1.jsx, boards 50 and 62). With
// `href` the whole card is one link, so nothing inside it may be interactive. With `create` a
// second link under it starts a game at the venue (place search spec, P8).
export function VenueCard({
  venue,
  href,
  create,
}: {
  venue: VenueSummary;
  href?: string;
  create?: boolean;
}) {
  const { name, sports, price } = venue;
  const more = sports.length - SPORTS_SHOWN;
  const inner = (
    <>
      <VenueCover venue={venue} className="vv-cover" />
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
  const card = (
    <Link href={href} className="vv-card">
      {inner}
    </Link>
  );
  if (!create) return card;
  return (
    <div className="vv-cardset">
      {card}
      <Link
        href={newGameAt(venue.id)}
        className="vv-create"
        aria-label={`Create game at ${venue.name}`}
      >
        <Icon name="add" size={20} />
        Create game here
      </Link>
    </div>
  );
}

export const newGameAt = (venueId: string) => `/app/games/new?venue=${venueId}`;

export function VenuePrice({ price }: { price: VenueSummary["price"] }) {
  if (!price) return null;
  return (
    <span className="vv-price">
      From <b>{price.amount} ₼</b> / {price.unit}
    </span>
  );
}
