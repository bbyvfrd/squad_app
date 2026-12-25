"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { SportGlyph } from "@/components/ui/sport-chip";
import type { SportKey } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import type { MapHandle } from "@/lib/map/types";
import { cn } from "@/lib/ui/cn";

// Keeps its children at a point of the map while it moves.
export function OnMap({
  map,
  point: { lat, lng },
  anchor,
  children,
}: {
  map: MapHandle;
  point: Point;
  anchor: "center" | "bottom";
  children: React.ReactNode;
}) {
  const [element] = useState(() => {
    const div = document.createElement("div");
    div.className = "mp-at";
    // the free map names every marker it holds; the name belongs to what is inside
    div.setAttribute("role", "presentation");
    return div;
  });
  useEffect(() => {
    const unpin = map.pin(element, { lat, lng }, anchor);
    element.removeAttribute("aria-label");
    return unpin;
  }, [map, element, lat, lng, anchor]);
  return createPortal(children, element);
}

// The drop shape of one place, in the colours of its sport.
export function PlaceMark({
  sport,
  count = 1,
  chosen,
}: {
  sport?: SportKey; // none: a place where no sport is known
  count?: number;
  chosen?: boolean;
}) {
  return (
    <span className={cn("mp-mark", chosen && "is-chosen")}>
      {sport ? (
        <SportGlyph sport={sport} size={24} className="mp-mark-ic" />
      ) : (
        <span className="mp-mark-ic is-plain">
          <Icon name="location_on" size={24} />
        </span>
      )}
      {count > 1 && <span className="mp-mark-n">{count}</span>}
    </span>
  );
}
