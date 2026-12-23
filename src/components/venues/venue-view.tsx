// src/components/venues/venue-view.tsx
import { Icon } from "@/components/ui/icon";
import { IconLink } from "@/components/ui/icon-button";
import { SportGlyph, SportTint } from "@/components/ui/sport-chip";
import { SportTag } from "@/components/ui/sport-tag";
import { formatDate } from "@/lib/booking/time";
import type { IconName } from "@/lib/ui/icon-names";
import { formatPhone, formatPrice } from "@/lib/venues/format";
import type { VenueDetail } from "@/lib/venues/types";

// Port of VenuePage (design/screens/venues/screens-venues-v1.jsx, board 52). No server-only
// import here: the owner's preview will render it in the browser.
export function VenueView({
  venue,
  backHref,
  games,
  actions,
}: {
  venue: VenueDetail;
  backHref: string;
  games?: React.ReactNode; // what goes under "Open games here"
  actions?: React.ReactNode;
}) {
  const [first, ...rest] = venue.sports;
  return (
    <div className="v1-scroll is-flush">
      <SportTint sport={first} className="v1-hero">
        <div className="v1-hero-top">
          <IconLink href={backHref} icon="arrow_back" label="Back" className="v1-back" />
        </div>
        <div className="vv-hero-glyphs">
          <SportGlyph sport={first} className="v1-hero-glyph" />
          {rest.slice(0, 3).map((sport) => (
            <SportGlyph key={sport} sport={sport} size={24} className="vv-glyph-sm" />
          ))}
        </div>
      </SportTint>

      <div className="v1-titleblock">
        <h1 className="v1-title">{venue.name}</h1>
        <div className="vv-tags">
          {venue.sports.map((sport) => (
            <SportTag key={sport} sport={sport} />
          ))}
        </div>
      </div>

      <div className="v1-info">
        <InfoRow icon="location_on" title={venue.address} sub={venue.city.name} />
        <InfoRow
          icon="smartphone"
          title={formatPhone(venue.phone)}
          sub="Call the venue"
          href={`tel:${venue.phone}`}
        />
        {venue.price && (
          <InfoRow
            icon="payments"
            title={formatPrice(venue.price)}
            sub="Check the price with the venue"
          />
        )}
      </div>

      <p className="vv-note is-page">
        <Icon name="info" size={20} />
        <span>
          SQUAD doesn&apos;t book venues. The organizer arranges it with the venue directly.
        </span>
      </p>

      {venue.description && (
        <>
          <div className="hm-sec">
            <h2 className="hm-sec-title">About this venue</h2>
          </div>
          <div className="gd-about">
            <p>{venue.description}</p>
          </div>
        </>
      )}

      {games && (
        <>
          <div className="hm-sec">
            <h2 className="hm-sec-title">Open games here</h2>
          </div>
          {games}
        </>
      )}

      <p className="vv-updated">Updated {formatDate(venue.updatedAt)}</p>
      {actions && <div className="v1-action">{actions}</div>}
    </div>
  );
}

// One fact about the venue. With `href` the whole row is the phone link.
function InfoRow({
  icon,
  title,
  sub,
  href,
}: {
  icon: IconName;
  title: string;
  sub: string;
  href?: string;
}) {
  const body = (
    <>
      <span className="v1-info-ic">
        <Icon name={icon} size={24} />
      </span>
      <div className="v1-info-body">
        <div className="v1-info-title">{title}</div>
        <div className="v1-info-sub">{sub}</div>
      </div>
    </>
  );
  if (!href) return <div className="v1-infocard">{body}</div>;
  return (
    <a href={href} className="v1-infocard">
      {body}
      <span className="v1-row-go">
        <Icon name="call" size={24} />
      </span>
    </a>
  );
}
