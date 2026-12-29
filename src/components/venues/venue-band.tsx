// src/components/venues/venue-band.tsx
import { SportCourt } from "@/components/ui/sport-court";
import { SportGlyph, SportTint } from "@/components/ui/sport-chip";
import { cn } from "@/lib/ui/cn";
import type { VenueSummary } from "@/lib/venues/types";

const GLYPHS = 4;

// What stands in for a venue's photo: the lines of its first sport's court on that sport's
// tint, and a tile for each sport. `plain`: no tiles, for under a photo until it is there.
export function VenueBand({
  sports,
  plain,
  className,
}: Pick<VenueSummary, "sports"> & { plain?: boolean; className?: string }) {
  const [first, ...rest] = sports;
  return (
    <SportTint sport={first} className={cn("vv-band", className)}>
      <SportCourt sport={first} />
      {!plain && (
        <span className="vv-band-glyphs">
          <SportGlyph sport={first} className="vv-band-glyph" />
          {rest.slice(0, GLYPHS - 1).map((sport) => (
            <SportGlyph key={sport} sport={sport} size={24} className="vv-band-glyph is-small" />
          ))}
        </span>
      )}
    </SportTint>
  );
}
