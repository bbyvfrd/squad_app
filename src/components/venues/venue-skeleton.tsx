// src/components/venues/venue-skeleton.tsx
import { Skeleton } from "@/components/ui/skeleton";

// Port of VenueSkeleton (design/screens/venues): the shape of a loading VenueCard.
export function VenueSkeleton() {
  return (
    <div className="vv-card">
      <Skeleton style={{ width: 76, height: 76, borderRadius: 12, flex: "0 0 auto" }} />
      <div className="vv-body is-skel">
        <Skeleton shape="line" style={{ width: "58%", height: 15 }} />
        <Skeleton shape="line" style={{ width: "82%" }} />
        <Skeleton shape="line" style={{ width: "40%" }} />
      </div>
    </div>
  );
}
