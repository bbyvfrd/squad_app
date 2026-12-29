import { ViewLoading } from "@/components/map/view-loading";
import { SkeletonText } from "@/components/ui/skeleton";
import { VenueBigSkeleton } from "@/components/venues/venue-skeleton";

// The loading state of VenuesTab (design/screens/venues, board 50).
export default function Loading() {
  return (
    <ViewLoading>
      <div className="v1-list">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </ViewLoading>
  );
}

const CardSkeleton = () => (
  <VenueBigSkeleton>
    <div className="vv-create">
      <SkeletonText width={130} />
    </div>
  </VenueBigSkeleton>
);
