// src/components/venues/venue-skeleton.tsx
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The shape of a loading VenueCard with a price, in VenueCard's own boxes so that both are
// equally tall. `create`: with its line under it.
export function VenueSkeleton({ create }: { create?: boolean }) {
  const card = (
    <div className="vv-card">
      <Skeleton className="vv-cover" />
      <div className="vv-body">
        <span className="vv-name">
          <SkeletonText width="58%" />
        </span>
        <span className="vv-addr">
          <SkeletonText width="82%" />
        </span>
        <span className="vv-sports">
          <SkeletonText width="40%" />
        </span>
        <span className="vv-price">
          <b>
            <SkeletonText width="48%" />
          </b>
        </span>
      </div>
    </div>
  );
  if (!create) return card;
  return (
    <div className="vv-cardset">
      {card}
      <div className="vv-create">
        <SkeletonText width={130} />
      </div>
    </div>
  );
}
