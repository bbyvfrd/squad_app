"use client";

import { useEffect, useRef, useState } from "react";
import { V1Field } from "@/components/booking/v1-field";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { shrinkPhoto } from "@/lib/ui/shrink-photo";

const UNREADABLE = "Choose a JPEG, PNG or WebP photo";

// The cover photo of a listing. Not drawn on the v1 boards: it takes the look of the form's
// other fields. The photo is sent when the form is saved, so choosing one changes nothing yet.
export function PhotoField({
  url,
  reading,
  onReading,
  onChange,
}: {
  url: string | null; // the photo shown now
  reading: boolean; // held by the form, which can't be saved until the photo is ready
  onReading: (reading: boolean) => void;
  onChange: (photo: Blob | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0); // a slow photo must not take the place of one chosen after it
  const [error, setError] = useState<string>();

  // Add, Change and Remove replace each other. Keyboard focus moves on to what took the place
  // of the tapped one, unless it is somewhere else by now.
  const shown = useRef(url);
  useEffect(() => {
    if (shown.current === url) return;
    shown.current = url;
    if (document.activeElement === document.body) document.getElementById("field-photo")?.focus();
  }, [url]);

  async function read(file: File) {
    const turn = ++latest.current;
    setError(undefined);
    onReading(true);
    try {
      const photo = await shrinkPhoto(file);
      if (turn === latest.current) onChange(photo);
    } catch {
      if (turn === latest.current) setError(UNREADABLE);
    } finally {
      if (turn === latest.current) onReading(false);
    }
  }

  return (
    <V1Field
      name="photo"
      label="Cover photo"
      group
      hint="Players see it in the list and on your venue's page."
      error={error}
    >
      {({ id, "aria-labelledby": labelledBy, "aria-describedby": describedBy }) => (
        <div className="vv-photo" role="group" aria-labelledby={labelledBy} aria-busy={reading}>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Cover photo file"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // so the same file can be chosen again
              if (file) void read(file);
            }}
          />
          {url ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- see venue-cover.tsx */}
              <img src={url} alt="Your cover photo" className="vv-photo-shown" />
              <div className="vv-photo-actions">
                <Button
                  id={id}
                  variant="outline"
                  size="sm"
                  aria-describedby={describedBy}
                  onClick={() => input.current?.click()}
                >
                  <Icon name="image" size={16} />
                  <span>
                    Change <span className="sr-only">photo</span>
                  </span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    latest.current++;
                    onReading(false);
                    setError(undefined);
                    onChange(null);
                  }}
                >
                  <Icon name="delete" size={16} />
                  <span>
                    Remove <span className="sr-only">photo</span>
                  </span>
                </Button>
              </div>
            </>
          ) : (
            <button
              id={id}
              type="button"
              className="vv-photo-add"
              aria-describedby={describedBy}
              onClick={() => input.current?.click()}
            >
              {reading ? <span className="v1-spin" aria-hidden /> : <Icon name="image" size={24} />}
              {reading ? "Adding photo" : "Add photo"}
            </button>
          )}
        </div>
      )}
    </V1Field>
  );
}
