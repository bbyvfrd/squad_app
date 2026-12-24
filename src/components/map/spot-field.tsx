"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { V1Field } from "@/components/booking/v1-field";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { Point } from "@/lib/map/point";
import { StillMap } from "./place-map";
import { SpotPicker } from "./spot-picker";

// The exact spot of a place, in the forms. It is optional: without it a place is only text.
export function SpotField({
  value,
  onChange,
  near,
  hint,
}: {
  value: Point | null;
  onChange: (spot: Point | null) => void;
  near: Point | null; // where the map starts without a spot: the centre of the city
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // the dialog stays mounted, so closing restores focus
  const [changes, setChanges] = useState(0); // made here, not by the form around it
  const root = useRef<HTMLDivElement>(null);

  // Add, Change and Remove replace each other: the one that is there now takes the focus.
  useEffect(() => {
    if (changes) root.current?.querySelector<HTMLElement>("[data-main]")?.focus();
  }, [changes]);

  function pick() {
    setUsed(true);
    setOpen(true);
  }
  function change(spot: Point | null) {
    setOpen(false);
    onChange(spot);
    setChanges((n) => n + 1);
  }

  return (
    <V1Field name="spot" label="Exact spot" group hint={hint}>
      {({ id, "aria-labelledby": labelledBy, "aria-describedby": describedBy }) => (
        <div ref={root} id={id} role="group" aria-labelledby={labelledBy} className="mp-field">
          {value ? (
            <>
              <StillMap name="the spot" point={value} />
              <div className="mp-field-acts">
                <Button
                  variant="outline"
                  data-main
                  aria-label="Change the spot"
                  aria-describedby={describedBy}
                  size="sm"
                  onClick={pick}
                >
                  <Icon name="map" size={16} />
                  Change
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Remove the spot"
                  onClick={() => change(null)}
                >
                  <Icon name="delete" size={16} />
                  Remove
                </Button>
              </div>
            </>
          ) : (
            <button
              type="button"
              data-main
              className="mp-add"
              aria-describedby={describedBy}
              onClick={pick}
            >
              <Icon name="map" size={24} />
              Set on the map
            </button>
          )}
          {/* in the body, outside the form: its buttons are not the form's */}
          {used &&
            createPortal(
              <SpotPicker
                open={open}
                onClose={() => setOpen(false)}
                start={value}
                near={near}
                onPick={change}
              />,
              document.body,
            )}
        </div>
      )}
    </V1Field>
  );
}
