import { ViewLoading } from "@/components/map/view-loading";
import { VenueSkeleton } from "@/components/venues/venue-skeleton";

// The loading state of VenuesTab (design/screens/venues, board 50).
export default function Loading() {
  return (
    <ViewLoading>
      <div className="v1-list">
        <VenueSkeleton create />
        <VenueSkeleton create />
        <VenueSkeleton create />
        <VenueSkeleton create />
      </div>
    </ViewLoading>
  );
}
