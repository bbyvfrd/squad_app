import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { VenueSkeleton } from "@/components/venues/venue-skeleton";

// The shape of the dashboard with venues on it.
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <div>
          <h1>Your venues</h1>
          <div className="hm-sub">
            <SkeletonText width={110} />
          </div>
        </div>
        <Skeleton shape="circle" style={{ width: 44, height: 44 }} />
      </div>
      <div className="vv-addwrap">
        <Skeleton style={{ height: 52, borderRadius: 14 }} />
      </div>
      <div className="v1-listhead">
        <div className="v1-listhead-title">
          <SkeletonText width={120} />
        </div>
      </div>
      <div className="v1-list">
        <OwnerSkeleton />
        <OwnerSkeleton />
      </div>
    </div>
  );
}

const OwnerSkeleton = () => (
  <div className="vv-own">
    <VenueSkeleton />
    <div className="vv-own-actions">
      <Skeleton style={{ borderRadius: 12 }} />
      <Skeleton style={{ borderRadius: 12 }} />
    </div>
  </div>
);
