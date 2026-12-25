// src/components/venues/venue-view.tsx
import { BackToList } from "@/components/booking/list-return";
import { PlaceMap, StillMap } from "@/components/map/place-map";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { SportGlyph, SportTint } from "@/components/ui/sport-chip";
import { SportTag } from "@/components/ui/sport-tag";
import { formatDate } from "@/lib/booking/time";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";
import { formatPhone, formatPrice, venuePlace } from "@/lib/venues/format";
import type { VenueDetail } from "@/lib/venues/types";

// Port of VenuePage (design/screens/venues/screens-venues-v1.jsx, boards 52 and 64). No
// server-only import here: the owner's preview renders it in the browser. A preview has
// nothing to tap but its own buttons. `updatedAt` is null for what is not saved yet.
export function VenueView({
  venue,
  backHref,
  onBack,
  preview,
  titleId,
  games,
  actions,
}: {
  venue: Omit<VenueDetail, "updatedAt"> & { updatedAt: string | null };
  backHref?: string; // one of the two. The list it was opened from comes first
  onBack?: () => void;
  preview?: boolean;
  titleId?: string; // to move the focus to the heading
  games?: React.ReactNode; // what goes under "Open games here"
  actions?: React.ReactNode;
}) {
  const [first, ...rest] = venue.sports;
  return (
    <div className="v1-scroll is-flush">
      {preview && (
        <div className="vv-previewbar">
          <Icon name="visibility" size={20} />
          <span>
            <b>Preview.</b> This is what players see.
          </span>
        </div>
      )}
      <SportTint sport={first} className={cn("v1-hero", venue.photo && "vv-hero-photo")}>
        {venue.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- see venue-cover.tsx
          <img src={venue.photo.page} alt={`Photo of ${venue.name}`} />
        )}
        <div className="v1-hero-top">
          {backHref ? (
            <BackToList fallback={backHref} />
          ) : (
            <IconButton onClick={onBack} icon="arrow_back" label="Back" className="v1-back" />
          )}
        </div>
        {!venue.photo && (
          <div className="vv-hero-glyphs">
            <SportGlyph sport={first} className="v1-hero-glyph" />
            {rest.slice(0, 3).map((sport) => (
              <SportGlyph key={sport} sport={sport} size={24} className="vv-glyph-sm" />
            ))}
          </div>
        )}
      </SportTint>

      <div className="v1-titleblock">
        <h1 className="v1-title" id={titleId} tabIndex={titleId ? -1 : undefined}>
          {venue.name}
        </h1>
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
          href={preview ? undefined : `tel:${venue.phone}`}
        />
        {venue.price && (
          <InfoRow
            icon="payments"
            title={formatPrice(venue.price)}
            sub="Check the price with the venue"
          />
        )}
      </div>
      {preview ? (
        venue.point && (
          <div className="mp-place is-page">
            <StillMap name={venue.name} point={venue.point} sport={first} />
          </div>
        )
      ) : (
        <PlaceMap
          className="is-page"
          name={venue.name}
          address={`${venue.name}, ${venuePlace(venue)}`}
          point={venue.point}
          sport={first}
          googlePlace={venue.googlePlace}
        />
      )}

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

      {(games || preview) && (
        <>
          <div className="hm-sec">
            <h2 className="hm-sec-title">Open games here</h2>
          </div>
          {preview ? <p className="vv-quiet">Open games at your venue appear here.</p> : games}
        </>
      )}

      <p className="vv-updated">
        Updated {venue.updatedAt ? formatDate(venue.updatedAt) : "today"}
      </p>
      {actions && <div className={cn("v1-action", !preview && "is-sticky")}>{actions}</div>}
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
