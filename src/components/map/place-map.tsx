"use client";

import { useEffect, useRef, useState } from "react";
import type { SportKey } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import { cn } from "@/lib/ui/cn";
import { Directions } from "./directions";
import { MapDialog, MapDialogFoot } from "./map-dialog";
import { MapButtons, MapFrame } from "./map-frame";
import { OnMap, PlaceMark } from "./marks";
import { useMap } from "./use-map";

const CLOSE = 15.5;

type Place = {
  name: string;
  address: string; // the whole place on one line, name first, for the map apps
  point: Point | null;
  sport?: SportKey;
};

// Where a game or a venue is: a small map that opens to a large one, and the way there. A place
// without an exact spot has only the button, which searches for its words.
export function PlaceMap({ className, ...place }: Place & { className?: string }) {
  const [open, setOpen] = useState(false);
  const { name, address, point, sport } = place;
  return (
    <div className={cn("mp-place", className)}>
      {point && (
        <div className="mp-small">
          <StillMap name={name} point={point} sport={sport} />
          <button
            type="button"
            className="mp-small-open"
            aria-label={`Open the map of ${name}`}
            onClick={() => setOpen(true)}
          />
        </div>
      )}
      <Directions place={address} point={point} />
      {point && (
        <MapDialog
          open={open}
          onClose={() => setOpen(false)}
          title={name}
          sub={address.startsWith(name) ? address.slice(name.length + 2) || undefined : address}
        >
          <LargeMap name={name} point={point} sport={sport} />
          <MapDialogFoot>
            <Directions place={address} point={point} />
          </MapDialogFoot>
        </MapDialog>
      )}
    </div>
  );
}

type Shown = { name: string; point: Point; sport?: SportKey };

// A picture of the spot. The library is fetched once the picture is near the screen, so a page
// that nobody scrolls costs nothing.
export function StillMap({ name, point, sport }: Shown) {
  const [near, setNear] = useState(false);
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: "200px" },
    );
    if (place.current) seen.observe(place.current);
    return () => seen.disconnect();
  }, []);
  const { box, map, status, retry } = useMap({
    label: `Map of ${name}`,
    still: true,
    wait: !near,
    view: () => ({ center: point, zoom: CLOSE }),
  });
  useEffect(() => {
    map?.go({ center: point }); // the spot was changed in a form
  }, [map, point]);
  return (
    <div ref={place} className="mp-still">
      <MapFrame box={box} status={status} retry={retry}>
        {map && <PlacePin map={map} point={point} sport={sport} />}
      </MapFrame>
    </div>
  );
}

function LargeMap({ name, point, sport }: Shown) {
  const { box, map, status, retry } = useMap({
    label: `Map of ${name}`,
    view: () => ({ center: point, zoom: CLOSE }),
  });
  return (
    <MapFrame box={box} status={status} retry={retry} className="is-fill">
      {map && <PlacePin map={map} point={point} sport={sport} />}
      <MapButtons map={map} />
    </MapFrame>
  );
}

function PlacePin({
  sport,
  ...at
}: Pick<React.ComponentProps<typeof OnMap>, "map" | "point"> & { sport?: SportKey }) {
  return (
    <OnMap {...at} anchor="bottom">
      <span className="mp-pin is-still" aria-hidden>
        <PlaceMark sport={sport} />
      </span>
    </OnMap>
  );
}
