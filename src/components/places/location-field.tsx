"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { V1Field } from "@/components/booking/v1-field";
import { StillMap } from "@/components/map/place-map";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import type { SportKey } from "@/lib/booking/types";
import type { OwnPlace } from "@/lib/places/types";
import { venuePlace } from "@/lib/venues/format";
import type { CityOnMap, VenueSummary } from "@/lib/venues/types";
import { LocationDialog } from "./location-dialog";
import type { FoundPlace } from "./place-finder";

// Where a game is: a listed venue, a place of the organizer's own, or not set.
export type Place = { kind: "venue"; venue: VenueSummary } | ({ kind: "own" } & FoundPlace) | null;

// A saved place, for the form that starts with it.
export const savedOwnPlace = (place: OwnPlace): Place => ({ kind: "own", address: null, ...place });

// One card in the form, empty or done. Everything about the place is decided on the screen it
// opens (location-dialog.tsx), so nothing is added to the form while someone fills it in.
export function LocationField({
  value,
  onChange,
  sport,
  venues,
  cities,
  homeCity,
  error,
}: {
  value: Place;
  onChange: (place: Place) => void;
  sport: SportKey | null; // its venues are listed first
  venues: boolean;
  cities: CityOnMap[];
  homeCity: string | null;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // the dialog stays mounted, so closing restores focus
  const [chose, setChose] = useState(0); // counts the choices made here
  const root = useRef<HTMLDivElement>(null);
  const nameId = useId();

  // Add gives way to Change, and Change to Add: the one that is there now takes the focus.
  useEffect(() => {
    if (chose) root.current?.querySelector<HTMLElement>("[data-main]")?.focus();
  }, [chose]);

  function openDialog() {
    setUsed(true);
    setOpen(true);
  }
  function choose(place: Place) {
    setOpen(false);
    onChange(place);
    setChose((n) => n + 1);
  }

  const shown = value && describe(value, cities);
  const hint =
    shown && !shown.point && value?.kind === "own"
      ? "Add a pin and players get directions to it."
      : undefined;
  return (
    <V1Field name="location" label="Location" group error={error} hint={hint}>
      {({ id, "aria-labelledby": labelledBy, "aria-describedby": describedBy }) => (
        <div ref={root} id={id} role="group" aria-labelledby={labelledBy} className="vv-location">
          {shown ? (
            <div className="lc-card">
              <div className="lc-card-top">
                {shown.point && (
                  <StillMap name={shown.name} point={shown.point} sport={shown.sport} />
                )}
                <div className="lc-card-row">
                  {shown.sport ? (
                    <SportChip sport={shown.sport} />
                  ) : (
                    <span className="vv-plainic">
                      <Icon name="location_on" size={24} />
                    </span>
                  )}
                  <span className="vv-body" id={nameId}>
                    <span className="vv-name">{shown.name}</span>{" "}
                    {shown.where && <span className="vv-addr">{shown.where}</span>}
                  </span>
                </div>
                {/* for a finger: the button below says the same in words */}
                <span className="lc-card-tap" aria-hidden onClick={openDialog} />
              </div>
              <div className="lc-card-acts">
                <button
                  type="button"
                  data-main
                  aria-label="Change location"
                  aria-describedby={`${nameId} ${describedBy ?? ""}`.trim()}
                  onClick={openDialog}
                >
                  <Icon name="edit" size={20} />
                  Change
                </button>
                <button type="button" aria-label="Remove location" onClick={() => choose(null)}>
                  <Icon name="close" size={20} />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              data-main
              className="vv-pick"
              aria-describedby={describedBy}
              onClick={openDialog}
            >
              <span className="vv-plainic">
                <Icon name="location_on" size={24} />
              </span>
              <span className="vv-body">
                <span className="vv-name">Add a location</span>{" "}
                <span className="vv-addr">
                  {venues ? "A venue, or any other place" : "Any place, with a pin on the map"}
                </span>
              </span>
              <Icon name="chevron_right" size={24} />
            </button>
          )}
          {value?.kind === "venue" && (
            <p className="vv-note">
              <Icon name="info" size={20} />
              <span>SQUAD doesn&apos;t book venues. Arrange it with the venue directly.</span>
            </p>
          )}
          {/* in the body, outside the Create game form: its search must not submit it */}
          {used &&
            createPortal(
              <LocationDialog
                open={open}
                onClose={() => setOpen(false)}
                value={value}
                onDone={choose}
                sport={sport}
                venues={venues}
                cities={cities}
                homeCity={homeCity}
              />,
              document.body,
            )}
        </div>
      )}
    </V1Field>
  );
}

function describe(place: NonNullable<Place>, cities: CityOnMap[]) {
  if (place.kind === "venue") {
    const { name, point, sports } = place.venue;
    return { name, where: venuePlace(place.venue), point, sport: sports[0] };
  }
  const { name, address, city, point } = place;
  const where = [address, cities.find((c) => c.key === city)?.name].filter(Boolean).join(", ");
  return { name, where, point, sport: undefined };
}
