import { Card } from "@/components/ui/card";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SkeletonSpots } from "@/components/ui/spots";

// The shape of a loading GameCard, in GameCard's own boxes so that both are equally tall.
export function SkeletonCard() {
  return (
    <Card className="v1-card">
      <div className="v1-card-top">
        <Skeleton style={{ width: 44, height: 44, borderRadius: 12 }} />
        <div className="v1-card-head">
          <div className="v1-card-title">
            <SkeletonText width="70%" />
          </div>
          <div className="v1-card-when">
            <SkeletonText width="50%" />
          </div>
        </div>
        <Skeleton style={{ width: 52, height: 23, borderRadius: 6 }} />
      </div>
      <div className="v1-card-meta">
        <span className="v1-meta">
          <SkeletonText width={130} />
        </span>
        <Skeleton style={{ width: 96, height: 27, borderRadius: 99 }} />
      </div>
      <SkeletonSpots />
      <div className="v1-card-foot">
        <div className="v1-going">
          <Skeleton shape="circle" style={{ width: 31, height: 31 }} />
          <span className="v1-going-n">
            <SkeletonText width={52} />
          </span>
        </div>
      </div>
    </Card>
  );
}

// The shape of a loading GameRow.
export function SkeletonRow() {
  return (
    <div className="v1-row is-static">
      <Skeleton style={{ width: 44, height: 44, borderRadius: 12 }} />
      <div className="v1-row-body">
        <div className="v1-row-title">
          <SkeletonText width="65%" />
        </div>
        <div className="v1-row-sub">
          <SkeletonText width="80%" />
        </div>
        <div className="v1-row-badges">
          <Skeleton style={{ width: 72, height: 23, borderRadius: 6 }} />
        </div>
      </div>
    </div>
  );
}

// The shape of a fact about a game or a venue: an icon, a line and a smaller one.
export function SkeletonInfo() {
  return (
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
}
