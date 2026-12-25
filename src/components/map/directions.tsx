"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { directionLinks, searchLinks } from "@/lib/map/directions";
import type { Point } from "@/lib/map/point";

// Hands the place over to the map app the player already uses. Without an exact spot that app
// searches for the words instead, and the button says so.
export function Directions({
  place,
  point,
  placeId,
  className,
}: {
  place: string; // its name and address, on one line
  point: Point | null;
  placeId?: string; // on Google Maps, when the point is that place
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const title = point ? "Directions" : "Find on a map";
  return (
    <>
      <Button variant="outline" className={className} onClick={() => setOpen(true)}>
        <Icon name={point ? "directions" : "search"} size={20} />
        {title}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} sub={place}>
        <ul className="mp-apps">
          {(point ? directionLinks(point, placeId) : searchLinks(place, placeId)).map(
            ({ app, href }) => (
              <li key={app}>
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="mp-app"
                  onClick={() => setOpen(false)}
                >
                  {app}
                  <Icon name="open_in_new" size={20} />
                </a>
              </li>
            ),
          )}
        </ul>
      </Sheet>
    </>
  );
}
