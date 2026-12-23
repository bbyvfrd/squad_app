import { SkeletonCard } from "@/components/booking/skeleton-card";
import { UrlSportChips } from "@/components/booking/url-sport-chips";
import { Skeleton } from "@/components/ui/skeleton";

// Port of the loading state and SkeletonCard (design/screens/core-loop).
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Games</h1>
      </div>
      <UrlSportChips />
      <div className="v1-listhead">
        {/* 16px bar + margins = the 24px heading, so the list does not jump */}
        <Skeleton shape="line" style={{ width: 120, height: 16, margin: "4px 0" }} />
        <Skeleton shape="line" style={{ width: 72 }} />
      </div>
      <div className="v1-list">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
