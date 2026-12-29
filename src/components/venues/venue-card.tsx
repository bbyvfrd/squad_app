// src/components/venues/venue-card.tsx
import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { sportLabel } from "@/lib/ui/mappings";
import { venuePlace } from "@/lib/venues/format";
import type { VenueSummary } from "@/lib/venues/types";
import { PhotoStrip } from "./photo-strip";
import { VenueBand } from "./venue-band";
import { VenueCover } from "./venue-cover";

const SPORTS_SHOWN = 3;

// A venue with its photos across the whole card, to swipe through in the list (amenities and
// photos spec, C1). A tap on them or on the words opens `href`. `children` goes under it: what
// else can be done with the venue.
export function VenueBigCard({
  venue,
  href,
  children,
}: {
  venue: VenueSummary;
  href?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="vv-big">
      <PhotoStrip photos={venue.photos} size="wide" href={href} className="is-card">
        <VenueBand sports={venue.sports} plain={venue.photos.length > 0} />
      </PhotoStrip>
      {href ? (
        <Link href={href} className="vv-big-body">
          <VenueFacts venue={venue} />
        </Link>
      ) : (
        <div className="vv-big-body">
          <VenueFacts venue={venue} />
        </div>
      )}
      {children}
    </div>
  );
}

// The same facts beside a small cover, where there is less room: under the map and in search.
// Port of CardInner (design/screens/venues/screens-venues-v1.jsx, boards 50 and 62). The whole
// card is one link, so nothing inside it may be interactive. With `create` a second link under
// it starts a game at the venue (place search spec, P8).
export function VenueCard({
  venue,
  href,
  create,
}: {
  venue: VenueSummary;
  href: string;
  create?: boolean;
}) {
  const card = (
    <Link href={href} className="vv-card">
      <VenueCover venue={venue} className="vv-cover" />
      <span className="vv-body">
        <VenueFacts venue={venue} />
      </span>
    </Link>
  );
  if (!create) return card;
  return (
    <div className="vv-cardset">
      {card}
      <CreateGameHere venue={venue} />
    </div>
  );
}

function VenueFacts({ venue }: { venue: VenueSummary }) {
  const { name, sports, price } = venue;
  const more = sports.length - SPORTS_SHOWN;
  return (
    <>
      <span className="vv-name">{name}</span>
      <span className="vv-addr">{venuePlace(venue)}</span>
      <span className="vv-sports">
        {sports.slice(0, SPORTS_SHOWN).map(sportLabel).join(", ")}
        {more > 0 && ` +${more}`}
      </span>
      <VenuePrice price={price} />
    </>
  );
}

export function CreateGameHere({ venue }: { venue: Pick<VenueSummary, "id" | "name"> }) {
  return (
    <Link
      href={newGameAt(venue.id)}
      className="vv-create"
      aria-label={`Create game at ${venue.name}`}
    >
      <Icon name="add" size={20} />
      Create game here
    </Link>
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
