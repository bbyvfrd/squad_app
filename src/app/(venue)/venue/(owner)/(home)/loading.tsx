import { Skeleton } from "@/components/ui/skeleton";
import { VenueSkeleton } from "@/components/venues/venue-skeleton";

// Not drawn on its own: the loading state of board 50 under this screen's heading.
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Your venues</h1>
      </div>
      <div className="v1-listhead">
        {/* 16px bar + margins = the 24px heading, so the list does not jump */}
        <Skeleton shape="line" style={{ width: 120, height: 16, margin: "4px 0" }} />
      </div>
      <div className="v1-list">
        <VenueSkeleton />
        <VenueSkeleton />
      </div>
    </div>
  );
}
