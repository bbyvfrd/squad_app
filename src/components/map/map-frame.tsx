"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import type { MapHandle } from "@/lib/map/types";
import { cn } from "@/lib/ui/cn";
import type { MapStatus } from "./use-map";

// The map's box, what is over it, and what to say when it does not come.
export function MapFrame({
  box,
  status,
  retry,
  className,
  instead,
  children,
}: {
  box: React.RefObject<HTMLDivElement | null>;
  status: MapStatus;
  retry: () => void;
  className?: string;
  instead?: React.ReactNode; // another way to go on without a map
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("mp-frame", className)} aria-busy={status === "loading"}>
      <div ref={box} className="mp-canvas" />
      {status === "loading" && <span className="mp-loading">Loading map</span>}
      {children}
      {/* always there, so that a new text is read out */}
      <div role="status" className="mp-notice-slot">
        {status === "failed" && (
          <Notice title="The map didn't load" sub="Check your connection, then try again.">
            <Button variant="outline" onClick={retry}>
              <Icon name="refresh" size={20} />
              Try again
            </Button>
            {instead}
          </Notice>
        )}
        {status === "unsupported" && (
          <Notice title="No map here" sub="This browser can't show maps.">
            {instead}
          </Notice>
        )}
      </div>
    </div>
  );
}

function Notice({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mp-notice">
      <p className="mp-notice-title">{title}</p>
      <p className="mp-notice-sub">{sub}</p>
      <div className="mp-notice-acts">{children}</div>
    </div>
  );
}

// For people who can't pinch: a mouse, a keyboard or a switch.
export function MapButtons({
  map,
  onLocate,
  locating,
}: {
  map: MapHandle | null;
  onLocate?: () => void;
  locating?: boolean;
}) {
  return (
    <div className="mp-buttons">
      {onLocate && (
        <IconButton
          icon="my_location"
          label="My location"
          className={cn("mp-btn", locating && "is-busy")}
          aria-disabled={!map || locating}
          onClick={() => map && !locating && onLocate()}
        />
      )}
      <IconButton icon="add" label="Zoom in" className="mp-btn" onClick={() => map?.zoomBy(1)} />
      <IconButton
        icon="remove"
        label="Zoom out"
        className="mp-btn"
        onClick={() => map?.zoomBy(-1)}
      />
    </div>
  );
}
