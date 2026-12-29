"use client";

import { useEffect, useRef, useState } from "react";
import { V1Field } from "@/components/booking/v1-field";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/ui/cn";
import { PHOTO_CAP } from "@/lib/venues/types";
import type { usePhotos } from "./use-photos";

const ADD = "field-photos";
const tileId = (id: string) => `photo-${id}`;

// The photos of a listing. Not drawn on the v1 boards: it takes the look of the form's other
// fields. The first is the cover, as large as it is in the list. A tap on one opens a sheet to
// make it the cover or remove it.
export function PhotoField({
  photos,
  reading,
  error,
  add,
  remove,
  makeCover,
}: Pick<
  ReturnType<typeof usePhotos>,
  "photos" | "reading" | "error" | "add" | "remove" | "makeCover"
>) {
  const input = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const at = photos.findIndex((p) => p.id === opened);
  const many = photos.length;

  // The sheet gives the focus back to the tile it was opened from, which may be gone or moved.
  const focusNext = useRef<string>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  }, [photos]);
  function change(what: (id: string) => void, focus: string) {
    focusNext.current = focus;
    what(opened!);
    setOpened(null);
  }

  return (
    <V1Field
      name="photos"
      label="Photos"
      group
      count={`${many} / ${PHOTO_CAP}`}
      hint={
        many
          ? "Tap a photo to make it the cover or to remove it."
          : "Players swipe through them in the list and on your page. The first one is the cover."
      }
      error={error}
    >
      {({ "aria-labelledby": labelledBy, "aria-describedby": describedBy }) => (
        <div className="vv-photos" role="group" aria-labelledby={labelledBy} aria-busy={reading}>
          <input
            ref={input}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            aria-label="Photo files"
            hidden
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = ""; // so the same file can be chosen again
              void add(files);
            }}
          />
          {photos.map((photo, i) => (
            <button
              key={photo.id}
              id={tileId(photo.id)}
              type="button"
              className={cn("vv-photo", i === 0 && "is-cover")}
              aria-label={`Photo ${i + 1} of ${many}${i === 0 ? ", cover" : ""}`}
              aria-haspopup="dialog"
              onClick={() => setOpened(photo.id)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- see venue-cover.tsx */}
              <img src={photo.url} alt="" />
              {i === 0 && <span className="vv-photo-badge">Cover</span>}
            </button>
          ))}
          {many < PHOTO_CAP && (
            <button
              id={ADD}
              type="button"
              className="vv-photo-add"
              aria-describedby={describedBy}
              disabled={reading}
              onClick={() => input.current?.click()}
            >
              {reading ? <span className="v1-spin" aria-hidden /> : <Icon name="image" size={24} />}
              {reading ? "Adding" : many ? "Add more" : "Add photos"}
            </button>
          )}
          <Sheet
            open={at >= 0}
            onClose={() => setOpened(null)}
            title={`Photo ${at + 1} of ${many}`}
            sub={at === 0 ? "This is the cover." : undefined}
            foot={
              <div className={cn("v1-sheet-foot", at > 0 && "is-row")}>
                <Button variant="outline" onClick={() => change(remove, ADD)}>
                  Remove photo
                </Button>
                {at > 0 && (
                  <Button onClick={() => change(makeCover, tileId(opened!))}>Make it cover</Button>
                )}
              </div>
            }
          >
            {at >= 0 && (
              // eslint-disable-next-line @next/next/no-img-element -- see venue-cover.tsx
              <img src={photos[at].url} alt="The photo, uncut" className="vv-photo-large" />
            )}
          </Sheet>
        </div>
      )}
    </V1Field>
  );
}
