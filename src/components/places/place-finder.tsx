"use client";

import { useEffect, useRef, useState } from "react";
import { V1Box } from "@/components/booking/v1-field";
import { useMapsSetup } from "@/components/map/maps-setup";
import { Icon } from "@/components/ui/icon";
import { SkeletonText } from "@/components/ui/skeleton";
import { LOCATION_MAX, type SportKey } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import type { OwnPlace, PlaceHit } from "@/lib/places/types";
import { searchText } from "@/lib/search/text";
import type { VenueSummary } from "@/lib/venues/types";
import { usePlaceSearch } from "./use-place-search";
import { VenueResults } from "./venue-results";

const TYPING_PAUSE = 300; // ms

// A place as Google Maps answered it. The address is to show while it is here, not to save.
export type FoundPlace = OwnPlace & { address: string | null };

type Props = {
  near: Point | null; // places close to it come first
  onPlace: (place: FoundPlace) => void; // one from Google Maps
  // Create game also offers the listed venues, and a place that is on no map.
  venues?: { sport: SportKey | null; onPick: (venue: VenueSummary) => void };
  onPin?: (name: string) => void;
  onName?: (name: string) => void;
};

// Finding a place: one box for SQUAD's venues, places and addresses. What can be done without a
// search has its fixed line under the box, so only the results change while someone types.
export function PlaceFinder({ near, onPlace, venues, onPin, onName }: Props) {
  const { search } = useMapsSetup();
  const [text, setText] = useState("");
  const [query, setQuery] = useState<string>(); // what was last asked for
  const input = useRef<HTMLInputElement>(null);
  const google = usePlaceSearch(query, near, !search);

  const typed = text.trim();
  const wanted = searchText(text);
  // too long for a name or address search; it can still be used as the name
  const unsearchable = typed !== "" && wanted === undefined;

  useEffect(() => {
    if (unsearchable) return;
    const timer = setTimeout(() => setQuery(wanted), TYPING_PAUSE);
    return () => clearTimeout(timer);
  }, [wanted, unsearchable]);

  const label = search
    ? venues
      ? "Venue, place or address"
      : "Place or address"
    : venues
      ? "Search venues or type a place"
      : "Name of the place";
  // Google knows most places: a name alone is offered when it doesn't help
  const noHelp = !search || (google.settled && !google.answer?.hits?.length);

  return (
    <div className="lc-find">
      <div className="lc-find-top">
        <V1Box icon="search">
          <input
            ref={input}
            type="text"
            aria-label={label}
            placeholder={label}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={LOCATION_MAX}
            value={text}
            onChange={(e) => {
              google.goOn();
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (!unsearchable) setQuery(wanted);
            }}
          />
          {text && (
            <button
              type="button"
              className="vv-clear"
              aria-label="Clear"
              onClick={() => {
                google.goOn();
                setText("");
                input.current?.focus(); // the button goes away
              }}
            >
              <Icon name="close" size={20} />
            </button>
          )}
        </V1Box>
        {onPin && (
          <button
            type="button"
            className="lc-line"
            onClick={() => {
              google.goOn();
              onPin(typed);
            }}
          >
            <Icon name="map" size={24} />
            Put a pin on the map
            <Icon name="chevron_right" size={24} />
          </button>
        )}
      </div>
      <div className="lc-find-list">
        {!unsearchable && venues && <VenueResults query={query} {...venues} />}
        {!unsearchable && search && query && (
          <GoogleResults {...google} query={query} onPlace={onPlace} />
        )}
        {onName && typed && (unsearchable || noHelp) && (
          <button
            type="button"
            className="vv-pick"
            onClick={() => {
              google.goOn();
              onName(typed);
            }}
          >
            <span className="vv-plainic">
              <Icon name="edit" size={24} />
            </span>
            <span className="vv-body">
              <span className="vv-name">Use &quot;{typed}&quot;</span>{" "}
              <span className="vv-addr">Add the city and a pin yourself</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

// Google asks for its name beside its places wherever they show without its map.
function GoogleResults({
  long,
  answer,
  open,
  onPlace,
}: ReturnType<typeof usePlaceSearch> & Pick<Props, "onPlace"> & { query: string }) {
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function pick(hit: PlaceHit) {
    if (opening) return;
    setOpening(hit.id);
    setFailed(false);
    try {
      const place = await open(hit);
      if (!place) return;
      const { id, address, city, point } = place;
      onPlace({
        name: hit.name.slice(0, LOCATION_MAX).trim(),
        address: address === hit.name ? null : address,
        city: city?.key ?? null,
        point,
        googlePlace: { id, ownSpot: false },
      });
    } catch {
      setFailed(true);
    } finally {
      setOpening(null);
    }
  }

  return (
    <section className="vv-sheetlist" aria-label="Google Maps">
      <h3 className="lc-google" translate="no">
        Google Maps
      </h3>
      {failed && (
        <p className="lc-none" role="alert">
          That place didn&apos;t load. Try again.
        </p>
      )}
      {!long && <p className="lc-none">Type a little more to search places and addresses.</p>}
      {long && !answer && (
        <div aria-busy="true" className="vv-sheetlist">
          <span className="sr-only">Searching Google Maps</span>
          <HitSkeleton />
          <HitSkeleton />
          <HitSkeleton />
        </div>
      )}
      {answer?.hits?.map((hit) => (
        <button
          key={hit.id}
          type="button"
          className="vv-pick"
          aria-busy={opening === hit.id || undefined}
          onClick={() => pick(hit)}
        >
          <span className="vv-plainic">
            <Icon name="location_on" size={24} />
          </span>
          <span className="vv-body">
            <span className="vv-name">{hit.name}</span>{" "}
            {hit.area && <span className="vv-addr">{hit.area}</span>}
          </span>
          {opening === hit.id && <span className="v1-spin" aria-hidden />}
        </button>
      ))}
      {answer && !answer.hits?.length && (
        <p className="lc-none" role="status">
          {answer.hits ? "Nothing found there." : "Search isn't available right now."}
        </p>
      )}
    </section>
  );
}

function HitSkeleton() {
  return (
    <div className="vv-pick">
      <span className="vv-plainic" />
      <span className="vv-body">
        <span className="vv-name">
          <SkeletonText width="54%" />
        </span>
        <span className="vv-addr">
          <SkeletonText width="32%" />
        </span>
      </span>
    </div>
  );
}
