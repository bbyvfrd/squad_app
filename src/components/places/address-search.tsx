"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { MapDialog } from "@/components/map/map-dialog";
import { useMapsSetup } from "@/components/map/maps-setup";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { Point } from "@/lib/map/point";
import { PlaceFinder, type FoundPlace } from "./place-finder";

// Fills the address of a venue from Google Maps. The fields stay the owner's to correct. Without
// place search there is nothing here, and the owner types it.
export function AddressSearch({
  near,
  onFound,
}: {
  near: Point | null;
  onFound: (place: FoundPlace) => void;
}) {
  const { search } = useMapsSetup();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // the dialog stays mounted, so closing restores focus
  const close = () => setOpen(false);
  if (!search) return null;
  return (
    <div className="lc-fill">
      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
      >
        <Icon name="search" size={20} />
        Find it on Google Maps
      </Button>
      <p className="v1-hint">Fills in the address, the city and the exact spot.</p>
      {/* in the body, outside the form */}
      {used &&
        createPortal(
          <MapDialog open={open} onClose={close} onBack={close} title="Find your venue">
            <PlaceFinder
              near={near}
              onPlace={(place) => {
                close();
                onFound(place);
              }}
            />
          </MapDialog>,
          document.body,
        )}
    </div>
  );
}
