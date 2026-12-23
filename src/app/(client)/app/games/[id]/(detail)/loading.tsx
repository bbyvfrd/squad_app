import { IconLink } from "@/components/ui/icon-button";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SkeletonSpots } from "@/components/ui/spots";

// The shape of DetailView for a player. The organizer's has one more row, above the roster.
export default function Loading() {
  return (
    <div className="v1-scroll is-flush">
      <div className="v1-hero bg-input">
        <div className="v1-hero-top">
          <IconLink href="/app/games" icon="arrow_back" label="Back" className="v1-back" />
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
        <InfoCard />
        <InfoCard />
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

const SectionHead = ({ title }: { title: string }) => (
  <div className="hm-sec">
    <h2 className="hm-sec-title">{title}</h2>
  </div>
);

const InfoCard = () => (
  <div className="v1-infocard">
    <Skeleton style={{ width: 42, height: 42, borderRadius: 12 }} />
    <div className="v1-info-body">
      <div className="v1-info-title">
        <SkeletonText width="60%" />
      </div>
      <div className="v1-info-sub">
        <SkeletonText width="40%" />
      </div>
    </div>
  </div>
);
