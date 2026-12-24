import { SkeletonNextGame } from "@/components/booking/next-game-card";
import { SkeletonCard, SkeletonRow } from "@/components/booking/skeleton-card";
import { SportRail } from "@/components/booking/sport-rail";
import { Bell } from "@/components/notifications/bell";
import { SearchLink } from "@/components/search/search-parts";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The shape of Home for someone with games: they come back most. Keep it in step with the
// top of page.tsx and home-header.tsx.
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <div>
          <h1>
            <span className="sr-only">Home</span>
            <SkeletonText width={150} />
          </h1>
          <div className="hm-sub">
            <SkeletonText width={120} />
          </div>
        </div>
        <Bell />
      </div>
      <SearchLink />
      <SportRail />
      <SectionHead />
      <SkeletonNextGame />
      <Skeleton className="mt-s3 block" style={{ height: 52, borderRadius: 14 }} />
      <SectionHead />
      <div className="v1-rows">
        <SkeletonRow />
        <SkeletonRow />
      </div>
      <SectionHead />
      <div className="v1-list">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}

const SectionHead = () => (
  <div className="hm-sec">
    <div className="hm-sec-title">
      <SkeletonText width={110} />
    </div>
  </div>
);
