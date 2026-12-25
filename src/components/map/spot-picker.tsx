"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { locate } from "@/lib/map/locate";
import { pointSchema, type Point } from "@/lib/map/point";
import { WHOLE_COUNTRY, type MapHandle, type View } from "@/lib/map/types";
import { MapDialog, MapDialogFoot } from "./map-dialog";
import { MapButtons, MapFrame } from "./map-frame";
import { PlaceMark } from "./marks";
import { useMap } from "./use-map";

const CLOSE = 16.5; // where a tap or "My location" goes
const EXACT = 15; // farther out, a finger's width is a whole street
const CITY = 12.5;

type Props = {
  start: Point | null; // the spot so far
  near: Point | null;
  onPick: (spot: Point) => void;
};

// Choosing a spot: the pin stays in the middle and the map moves under it, so no finger ever
// covers it. A tap brings that place to the middle, and the arrow keys, + and - work too.
export function SpotPicker({
  open,
  onClose,
  ...picker
}: Props & { open: boolean; onClose: () => void }) {
  return (
    <MapDialog open={open} onClose={onClose} title="Exact spot">
      <SpotMap {...picker} />
    </MapDialog>
  );
}

// The same without a dialog of its own, for a screen that is one already.
export function SpotMap({ start, near, onPick }: Props) {
  const [exact, setExact] = useState(false);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { box, map, status, retry } = useMap({
    label: "Map to choose the spot",
    view: (): View => {
      if (start) return { center: start, zoom: CLOSE };
      return near ? { center: near, zoom: CITY } : WHOLE_COUNTRY;
    },
    onMove: (moved) => setExact(moved.view().zoom >= EXACT),
    onTap: closeTo,
  });

  function closeTo(center: Point, on: MapHandle) {
    on.go({ center, zoom: Math.max(on.view().zoom, CLOSE) });
  }

  async function findMe() {
    setLocating(true);
    const { point, problem } = await locate();
    setLocating(false);
    if (!point) return setProblem(problem);
    setProblem(null);
    if (map) closeTo(point, map);
  }

  const hint = exact ? "Put the pin on the entrance." : "Zoom in until you can see the street.";
  return (
    <>
      <MapFrame box={box} status={status} retry={retry} className="is-fill">
        <span className="mp-aim" aria-hidden>
          <PlaceMark chosen />
        </span>
        <MapButtons map={map} onLocate={findMe} locating={locating} />
      </MapFrame>
      <MapDialogFoot>
        <p className="mp-hint" role="status">
          {problem ?? hint}
        </p>
        {exact ? (
          <Button
            disabled={status !== "ready"} // nobody can aim at a map they can't see
            onClick={() => map && onPick(pointSchema.parse(map.view().center))}
          >
            Set this spot
          </Button>
        ) : (
          <Button disabled={status !== "ready"} onClick={() => map?.go({ zoom: EXACT + 0.5 })}>
            Zoom in
          </Button>
        )}
      </MapDialogFoot>
    </>
  );
}
