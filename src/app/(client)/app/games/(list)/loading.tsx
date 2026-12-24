import { SkeletonCard } from "@/components/booking/skeleton-card";
import { UrlSportChips } from "@/components/booking/url-sport-chips";
import { ViewLoading } from "@/components/map/view-loading";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// Port of the loading state and SkeletonCard (design/screens/core-loop), under the shape of
// GamesFilters.
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Games</h1>
        <div className="gm-tools">
          <Skeleton style={{ width: 128, height: 44, borderRadius: 99 }} />
          <Skeleton style={{ width: 44, height: 44, borderRadius: 99 }} />
        </div>
      </div>
      <UrlSportChips />
      <div className="gm-days">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} style={{ flex: "0 0 auto", width: 54, height: 60, borderRadius: 14 }} />
        ))}
      </div>
      <div className="sqapp-filtered">
        <ViewLoading>
          <div className="gm-group-day">
            <SkeletonText width={90} />
          </div>
          <div className="v1-list">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </ViewLoading>
      </div>
    </div>
  );
}
