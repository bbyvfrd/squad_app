"use client";

import { useState } from "react";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { MapDialog, MapDialogFoot } from "@/components/map/map-dialog";
import { StillMap } from "@/components/map/place-map";
import { SpotMap } from "@/components/map/spot-picker";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { CityField } from "@/components/venues/city-field";
import { LOCATION_MAX, type SportKey } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import { cityOfPin } from "@/lib/places/city";
import type { CityOnMap } from "@/lib/venues/types";
import type { Place } from "./location-field";
import { PlaceFinder, type FoundPlace } from "./place-finder";

type Step = "find" | "pin" | "check";
const TITLES: Record<Step, string> = {
  find: "Location",
  pin: "Place the pin",
  check: "Check the place",
};

const blank = (name: string, city: string | null): FoundPlace => ({
  name,
  city,
  point: null,
  googlePlace: null,
  address: null,
});

// Choosing where a game is, on a screen of its own: find the place, check it, done. A listed venue
// needs no check, because its owner did that. A place chosen before opens on its check.
export function LocationDialog({
  open,
  onClose,
  value,
  onDone,
  sport,
  venues,
  cities,
  homeCity,
}: {
  open: boolean;
  onClose: () => void;
  value: Place;
  onDone: (place: Place) => void;
  sport: SportKey | null;
  venues: boolean; // whether any is listed
  cities: CityOnMap[];
  homeCity: string | null; // the key of the city to start from
}) {
  // Back goes to the one before, and from the first to the form
  const [steps, setSteps] = useState<Step[]>(["find"]);
  const [draft, setDraft] = useState(() => blank("", null));
  const [wasOpen, setWasOpen] = useState(false);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setSteps([value?.kind === "own" ? "check" : "find"]);
      setDraft(value?.kind === "own" ? value : blank("", null));
    }
  }

  const step = steps.at(-1)!;
  const goTo = (next: Step) => setSteps((s) => [...s, next]);
  const back = () => (steps.length > 1 ? setSteps((s) => s.slice(0, -1)) : onClose());
  const centerOf = (key: string | null) => cities.find((c) => c.key === key)?.center ?? null;

  function check(place: FoundPlace) {
    setDraft(place);
    setSteps((s) => [...s.slice(0, s.lastIndexOf("find") + 1), "check"]);
  }
  function setPin(point: Point) {
    const { googlePlace } = draft;
    check({
      ...draft,
      point,
      city: cities.length ? cityOfPin(point, draft.city, cities) : draft.city,
      // still that place, but no longer Google's spot
      googlePlace: googlePlace && { ...googlePlace, ownSpot: true },
    });
  }

  return (
    <MapDialog open={open} onClose={onClose} onBack={back} title={TITLES[step]}>
      {/* kept while the place is checked, so that Back returns to the same results */}
      <div className="lc-step" hidden={step !== "find"}>
        <PlaceFinder
          near={centerOf(homeCity)}
          venues={
            venues ? { sport, onPick: (venue) => onDone({ kind: "venue", venue }) } : undefined
          }
          onPlace={check}
          onName={(name) => check(blank(name, homeCity))}
          onPin={(name) => {
            setDraft(blank(name, null)); // the pin says which city
            goTo("pin");
          }}
        />
      </div>
      {step === "pin" && (
        <SpotMap start={draft.point} near={centerOf(draft.city ?? homeCity)} onPick={setPin} />
      )}
      {step === "check" && (
        <Check
          place={draft}
          onChange={(change) => setDraft((d) => ({ ...d, ...change }))}
          cities={cities}
          onPin={() => goTo("pin")}
          onOther={steps.length === 1 ? () => setSteps(["find"]) : undefined}
          onDone={(name) => onDone({ kind: "own", ...draft, name })}
        />
      )}
    </MapDialog>
  );
}

function Check({
  place,
  onChange,
  cities,
  onPin,
  onOther,
  onDone,
}: {
  place: FoundPlace;
  onChange: (change: Partial<FoundPlace>) => void;
  cities: CityOnMap[];
  onPin: () => void;
  onOther?: () => void; // when it was chosen before: Back leads to the form, not to the search
  onDone: (name: string) => void;
}) {
  const [error, setError] = useState<string>();
  const name = place.name.trim();
  return (
    <form
      className="lc-step"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation(); // React also passes it to the form that opened this
        if (name) return onDone(name);
        setError("Name the place");
        document.getElementById("field-place")?.focus();
      }}
    >
      <div className="lc-check">
        {onOther && (
          <button type="button" className="lc-line" onClick={onOther}>
            <Icon name="search" size={24} />
            Find another place
            <Icon name="chevron_right" size={24} />
          </button>
        )}
        {place.point ? (
          <div className="lc-spot">
            <StillMap name={name || "the place"} point={place.point} />
            <button type="button" className="lc-move" onClick={onPin}>
              <Icon name="location_on" size={20} />
              Move the pin
            </button>
            {place.address && <p className="lc-address">{place.address}</p>}
          </div>
        ) : (
          <button type="button" className="mp-add" onClick={onPin}>
            <Icon name="map" size={24} />
            Put a pin on the map
          </button>
        )}
        <V1Field name="place" label="Name" required hint="Players see this name." error={error}>
          {(control) => (
            <V1Box error={error}>
              <input
                {...control}
                value={place.name}
                onChange={(e) => {
                  onChange({ name: e.target.value });
                  setError(undefined);
                }}
                placeholder="What players call it"
                maxLength={LOCATION_MAX}
                autoComplete="off"
                enterKeyHint="done"
                required
              />
            </V1Box>
          )}
        </V1Field>
        {cities.length > 0 && (
          <CityField
            cities={cities}
            value={place.city ?? ""}
            onChange={(city) => onChange({ city: city || null })}
            hint="Players can filter games by city."
          />
        )}
      </div>
      <MapDialogFoot>
        <Button type="submit">Use this place</Button>
      </MapDialogFoot>
    </form>
  );
}
