"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/icon-button";
import type { VenuePhoto } from "@/lib/venues/types";
import { PhotoStrip } from "./photo-strip";

// The photos at the top of a venue's page. A tap shows the whole photo: here its edges are cut
// off to fill the space. `still`: the owner's preview, where they can only be swiped.
export function VenuePhotos({
  photos,
  name,
  still,
  children,
}: {
  photos: VenuePhoto[];
  name: string;
  still?: boolean;
  children?: React.ReactNode; // what shows until a photo does
}) {
  const [opened, setOpened] = useState<number | null>(null);
  return (
    <>
      <PhotoStrip
        photos={photos}
        size="page"
        name={name}
        onOpen={still ? undefined : setOpened}
        ahead
        className="is-page"
      >
        {children}
      </PhotoStrip>
      {!still && (
        <PhotoViewer photos={photos} name={name} at={opened} onClose={() => setOpened(null)} />
      )}
    </>
  );
}

// One photo over the whole phone, uncut, and the others beside it. The native dialog keeps the
// focus inside, closes on Escape or the phone's own Back, and gives the focus back.
function PhotoViewer({
  photos,
  name,
  at,
  onClose,
}: {
  photos: VenuePhoto[];
  name: string;
  at: number | null; // null = closed
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [turned, setTurned] = useState<number | null>(null);
  const open = at !== null;
  // Before the strip's own effect: it can only go to its first photo once it has a size.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="vv-viewer"
      data-theme="dark" // photos look best on dark, in either theme
      aria-label={`Photos of ${name}`}
      onClose={() => {
        setTurned(null);
        onClose();
      }}
    >
      {open && (
        <>
          <PhotoStrip
            photos={photos}
            size="page"
            name={name}
            start={at}
            onTurn={setTurned}
            ahead
            className="is-viewer"
          />
          <div className="vv-viewer-head">
            <span aria-live="polite">
              {photos.length > 1 && `${(turned ?? at) + 1} of ${photos.length}`}
            </span>
            <IconButton icon="close" label="Close" onClick={onClose} />
          </div>
        </>
      )}
    </dialog>
  );
}
