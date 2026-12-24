import { BackToList } from "@/components/booking/list-return";
import { SectionHead } from "@/components/booking/section-head";
import { SkeletonInfo } from "@/components/booking/skeleton-card";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SkeletonSpots } from "@/components/ui/spots";

// The shape of DetailView for a player. The organizer's has one more row, above the roster.
export default function Loading() {
  return (
    <div className="v1-scroll is-flush">
      <div className="v1-hero bg-input">
        <div className="v1-hero-top">
          <BackToList fallback="/app/games" />
          <Skeleton style={{ width: 52, height: 23, borderRadius: 6 }} />
        </div>
        <div className="v1-hero-bottom">
          <Skeleton className="v1-hero-glyph" style={{ borderRadius: 22 }} />
        </div>
      </div>

      <div className="v1-titleblock">
        <h1 className="v1-title">
          <span className="sr-only">Game</span>
          <SkeletonText width={230} />
        </h1>
        <Skeleton style={{ width: 96, height: 27, borderRadius: 99 }} />
      </div>

      <div className="v1-info">
        <SkeletonInfo />
        <SkeletonInfo />
      </div>

      <SectionHead title="Who's going" />
      <div className="v1-roster">
        <SkeletonSpots />
        <div className="v1-people">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="v1-person">
              <Skeleton shape="circle" style={{ width: 48, height: 48 }} />
              <span className="v1-person-nm">
                <SkeletonText width={44} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <SectionHead title="Organizer" />
      <div className="v1-host">
        <Skeleton shape="circle" style={{ width: 48, height: 48 }} />
        <div className="flex-1">
          <div className="v1-host-name">
            <SkeletonText width="50%" />
          </div>
          <div className="v1-host-role">
            <SkeletonText width={70} />
          </div>
        </div>
      </div>

      <div className="v1-action">
        <Skeleton style={{ height: 52, borderRadius: 14 }} />
      </div>
    </div>
  );
}
