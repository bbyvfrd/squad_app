"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { cn } from "@/lib/ui/cn";
import type { PhotoSize, VenuePhoto } from "@/lib/venues/types";

// A venue's photos side by side, one at a time. A finger swipes them, the browser's own
// scrolling. A mouse gets arrows, which stay out of the way of a keyboard and a screen reader.
// The caller's class sizes it. What lies under it (`children`) shows until a photo does.
export function PhotoStrip({
  photos,
  size,
  name,
  href,
  onOpen,
  start = 0,
  onTurn,
  ahead,
  className,
  children,
}: {
  photos: VenuePhoto[];
  size: PhotoSize;
  name?: string; // the venue's, to name the photos. Without it they are decorative
  // What a tap does: opens this page, or whatever the caller wants with that photo.
  href?: string;
  onOpen?: (index: number) => void;
  start?: number;
  onTurn?: (index: number) => void;
  ahead?: boolean; // fetches the next photo at once, not when someone reaches for it
  className?: string;
  children?: React.ReactNode;
}) {
  const view = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(start);
  // The photos fetched so far, as first and last. A list of venues would fetch hundreds.
  const [wanted, setWanted] = useState([start, start + (ahead ? 1 : 0)]);
  const last = photos.length - 1;
  const at = Math.min(index, last);

  useEffect(() => {
    if (start && view.current) {
      view.current.scrollTo({ left: start * view.current.clientWidth, behavior: "instant" });
    }
  }, [start]);

  const reach = (i: number) =>
    setWanted(([from, to]) =>
      i - 1 >= from && i + 1 <= to ? [from, to] : [Math.min(from, i - 1), Math.max(to, i + 1)],
    );

  function onScroll() {
    const { scrollLeft, clientWidth } = view.current!;
    const now = Math.round(scrollLeft / (clientWidth || 1));
    if (now === index) return;
    setIndex(now);
    reach(now);
    onTurn?.(now);
  }

  // how smoothly it goes is up to the style, which knows about reduced motion
  const turn = (to: number) => view.current?.scrollTo({ left: to * view.current.clientWidth });

  const shared = { ref: view as React.Ref<never>, className: "vv-strip-view", onScroll };
  const slides = photos.map((photo, i) => {
    const alt = name ? (last ? `Photo ${i + 1} of ${last + 1}, ${name}` : `Photo of ${name}`) : "";
    const image = i >= wanted[0] && i <= wanted[1] && (
      // eslint-disable-next-line @next/next/no-img-element -- see venue-cover.tsx
      <img
        src={photo[size]}
        alt={alt}
        draggable={false}
        decoding="async"
        loading={name ? undefined : "lazy"}
      />
    );
    if (!onOpen) {
      return (
        <span key={photo.id} className="vv-slide">
          {image}
        </span>
      );
    }
    return (
      <button
        key={photo.id}
        type="button"
        className="vv-slide"
        aria-label={alt}
        aria-haspopup="dialog"
        onClick={() => onOpen(i)}
      >
        {image}
      </button>
    );
  });

  return (
    <div className={cn("vv-strip", className)} onPointerEnter={() => reach(at)}>
      {children}
      {href ? (
        // the words beside it are the link for a keyboard and a screen reader
        <Link {...shared} href={href} tabIndex={-1} aria-hidden draggable={false}>
          {slides}
        </Link>
      ) : (
        <div
          {...shared}
          {...(!onOpen && last > 0 && { tabIndex: 0, role: "group", "aria-label": "Photos" })}
        >
          {slides}
        </div>
      )}
      {last > 0 && (
        <>
          <Arrow icon="chevron_left" onClick={() => turn(at - 1)} disabled={at === 0} />
          <Arrow icon="chevron_right" onClick={() => turn(at + 1)} disabled={at === last} />
          <span className="vv-dots" aria-hidden>
            {photos.map((photo, i) => (
              <i key={photo.id} className={cn(i === at && "is-on")} />
            ))}
          </span>
        </>
      )}
    </div>
  );
}

function Arrow({
  icon,
  ...rest
}: { icon: "chevron_left" | "chevron_right" } & Pick<
  React.ComponentProps<"button">,
  "onClick" | "disabled"
>) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      className={cn("vv-turn", icon === "chevron_right" && "is-next")}
      {...rest}
    >
      <Icon name={icon} size={24} />
    </button>
  );
}
