import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SPORT_KEYS } from "@/lib/booking/types";

// The profile's shape, with the words that are the same for everyone already in place.
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Profile</h1>
      </div>

      <div className="pf-card pf-who">
        <Skeleton shape="circle" style={{ width: 72, height: 72 }} />
        <div className="flex-1">
          <div className="pf-name">
            <SkeletonText width="58%" />
          </div>
          <div className="pf-line">
            <SkeletonText width="74%" />
          </div>
          <div className="pf-line">
            <SkeletonText width="32%" />
          </div>
        </div>
        <Skeleton style={{ width: 44, height: 44, borderRadius: 12 }} />
      </div>

      <div className="v1-opt mt-2.5">
        <Skeleton style={{ width: 40, height: 40, borderRadius: 12 }} />
        <span className="v1-opt-title">
          Your sports
          <span className="pf-line block font-normal">
            <SkeletonText width="56%" />
          </span>
        </span>
      </div>

      <div className="hm-sec">
        <h2 className="hm-sec-title">Your games</h2>
      </div>
      <dl className="pf-stats">
        {["Played", "Hosted"].map((term) => (
          <div key={term} className="pf-card pf-stat">
            <dt>{term}</dt>
            <dd>
              <Skeleton style={{ display: "block", width: 40, height: 30 }} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="v1-opt">
        <Skeleton style={{ width: 40, height: 40, borderRadius: 12 }} />
        <Skeleton shape="line" style={{ width: "36%", height: 14 }} />
      </div>

      <div className="hm-sec">
        <h2 className="hm-sec-title">Your levels</h2>
      </div>
      <div className="pf-card pf-levels">
        {SPORT_KEYS.map((sport) => (
          <div key={sport} className="pf-level">
            <Skeleton className="pf-sport" />
            <Skeleton shape="line" style={{ width: "38%", height: 14 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
