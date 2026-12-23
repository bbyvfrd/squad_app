// src/components/venues/location-field.tsx
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import type { SportKey } from "@/lib/booking/types";
import { venuePlace } from "@/lib/venues/format";
import type { VenueSummary } from "@/lib/venues/types";
import { VenuePicker } from "./venue-picker";

// Where a game is: a listed venue, a typed place, or not set.
export type Place = { kind: "venue"; venue: VenueSummary } | { kind: "typed"; text: string } | null;

// Port of LocationField (design/screens/venues/screens-venues-v1.jsx, board 53).
export function LocationField({
  value,
  onChange,
  sport,
  error,
}: {
  value: Place;
  onChange: (place: Place) => void;
  sport: SportKey | null; // its venues are listed first
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // the sheet stays mounted, so closing restores focus
  const [chose, setChose] = useState(0); // counts the choices made here
  const root = useRef<HTMLDivElement>(null);
  const chosenId = useId();

  // The button that was pressed is gone: the one that replaced it takes the focus.
  useEffect(() => {
    if (chose) root.current?.querySelector("button")?.focus();
  }, [chose]);

  function choose(place: Place) {
    setOpen(false);
    onChange(place);
    setChose((n) => n + 1);
  }

  return (
    <V1Field name="location" label="Location" group error={error}>
      {({ id, "aria-labelledby": labelledBy, "aria-describedby": describedBy }) => (
        <div ref={root} id={id} role="group" aria-labelledby={labelledBy} className="vv-location">
          {value === null ? (
            <button
              type="button"
              className="vv-pick"
              aria-describedby={describedBy}
              onClick={() => {
                setUsed(true);
                setOpen(true);
              }}
            >
              <span className="vv-plainic">
                <Icon name="location_on" size={24} />
              </span>
              <span className="vv-body">
                <span className="vv-name">Add a location</span>{" "}
                <span className="vv-addr">Pick a venue or type any place</span>
              </span>
              <Icon name="chevron_right" size={24} />
            </button>
          ) : (
            <div className="vv-pick">
              {value.kind === "venue" ? (
                <SportChip sport={value.venue.sports[0]} />
              ) : (
                <span className="vv-plainic">
                  <Icon name="location_on" size={24} />
                </span>
              )}
              <span className="vv-body" id={chosenId}>
                <span className="vv-name">
                  {value.kind === "venue" ? value.venue.name : value.text}
                </span>
                <span className="vv-addr">
                  {value.kind === "venue" ? venuePlace(value.venue) : "Typed by you"}
                </span>
              </span>
              <button
                type="button"
                className="vv-clear"
                aria-label="Remove location"
                aria-describedby={chosenId}
                onClick={() => choose(null)}
              >
                <Icon name="close" size={20} />
              </button>
            </div>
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
              <VenuePicker
                open={open}
                onClose={() => setOpen(false)}
                sport={sport}
                onPick={choose}
              />,
              document.body,
            )}
        </div>
      )}
    </V1Field>
  );
}
