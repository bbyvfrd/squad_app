import { cn } from "@/lib/ui/cn";
import { Skeleton, SkeletonText } from "./skeleton";

export function Spots({
  taken,
  capacity,
  cancelled,
  past,
  className,
}: {
  taken: number;
  capacity: number;
  cancelled?: boolean; // nothing left to take: say so instead of counting
  past?: boolean; // the game has started: no "spots left" to offer
  className?: string;
}) {
  const left = Math.max(0, capacity - taken);
  const pct = capacity > 0 ? Math.round((taken / capacity) * 100) : 0;
  const state = cancelled
    ? "is-cancelled" // bridge rule in globals.css
    : left === 0
      ? "is-full"
      : left <= 2
        ? "is-filling"
        : "is-open";
  return (
    <div className={cn("sq-spots", className)}>
      <div className="sq-spots-row">
        <span className="sq-spots-label">
          {taken}/{capacity} players
        </span>
        {!(past && !cancelled && left > 0) && (
          <span className={cn("sq-spots-state", state)}>
            {cancelled
              ? "Cancelled"
              : left === 0
                ? "Full"
                : `${left} ${left === 1 ? "spot" : "spots"} left`}
          </span>
        )}
      </div>
      <div className="sq-spots-track" role="img" aria-label={`${taken} of ${capacity} spots taken`}>
        <div className={cn("sq-spots-fill", state)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// The shape of loading Spots.
export function SkeletonSpots() {
  return (
    <div className="sq-spots">
      <div className="sq-spots-row">
        <span className="sq-spots-label">
          <SkeletonText width={76} />
        </span>
      </div>
      <Skeleton style={{ height: 6, borderRadius: 99 }} />
    </div>
  );
}
