// src/components/venues/venue-cover.tsx
import { SportCover } from "@/components/ui/sport-chip";
import { cn } from "@/lib/ui/cn";
import type { VenueSummary } from "@/lib/venues/types";

// A venue's small cover: its first photo, over the first sport's tint. The tint is what shows
// while the photo loads, if it can't, or if there is none. Decorative, like the tint: the card
// names the venue. The caller's class sizes and rounds it.
export function VenueCover({
  venue,
  className,
}: {
  venue: Pick<VenueSummary, "sports" | "photos">;
  className?: string;
}) {
  const [sport] = venue.sports;
  const [cover] = venue.photos;
  if (!cover) return <SportCover sport={sport} className={className} />;
  return (
    <span className={cn("vv-photobox", className)}>
      <SportCover sport={sport} className="vv-photobox-under" />
      {/* next/image would fetch it without the session, and it is already the right size */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cover.card} alt="" loading="lazy" decoding="async" />
    </span>
  );
}
