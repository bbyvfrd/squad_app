// src/components/venues/venue-skeleton.tsx
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The shape of a loading VenueCard with a price, in VenueCard's own boxes so that both are
// equally tall.
export function VenueSkeleton() {
  return (
    <div className="vv-card">
      <Skeleton className="vv-cover" />
      <div className="vv-body">
        <Facts />
      </div>
    </div>
  );
}

// The same of a VenueBigCard. `children`: what goes under it.
export function VenueBigSkeleton({ children }: { children?: React.ReactNode }) {
  return (
    <div className="vv-big">
      <Skeleton className="vv-strip is-card" />
      <div className="vv-big-body">
        <Facts />
      </div>
      {children}
    </div>
  );
}

const Facts = () => (
  <>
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
  </>
);
