import { Skeleton } from "@/components/ui/skeleton";
import { VenueSkeleton } from "@/components/venues/venue-skeleton";

// The loading state of VenuesTab (design/screens/venues, board 50).
export default function Loading() {
  return (
    <>
      <div className="v1-listhead">
        {/* 16px bar + margins = the 24px heading, so the list does not jump */}
        <Skeleton shape="line" style={{ width: 90, height: 16, margin: "4px 0" }} />
      </div>
      <div className="v1-list">
        <VenueSkeleton />
        <VenueSkeleton />
        <VenueSkeleton />
        <VenueSkeleton />
      </div>
    </>
  );
}
