import { Skeleton } from "@/components/ui/skeleton";
import { SPORT_KEYS } from "@/lib/booking/types";

// The profile's shape: who, the two counts, past games, the levels.
export default function Loading() {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Profile</h1>
      </div>

      <div className="pf-card pf-who">
        <Skeleton shape="circle" style={{ width: 64, height: 64 }} />
        <div className="v1-skel-col">
          <Skeleton shape="line" style={{ width: "58%", height: 18 }} />
          <Skeleton shape="line" style={{ width: "74%" }} />
          <Skeleton shape="line" style={{ width: "32%" }} />
        </div>
      </div>

      <SectionHead width={118} />
      <div className="pf-stats">
        <Skeleton style={{ height: 82, borderRadius: 14 }} />
        <Skeleton style={{ height: 82, borderRadius: 14 }} />
      </div>
      <Skeleton style={{ display: "block", height: 64, borderRadius: 14 }} />

      <SectionHead width={112} />
      <div className="pf-card pf-levels">
        {SPORT_KEYS.map((sport) => (
          <div key={sport} className="pf-level">
            <Skeleton style={{ width: 36, height: 36, borderRadius: 10 }} />
            <Skeleton shape="line" style={{ width: "38%", height: 14 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionHead({ width }: { width: number }) {
  return (
    <div className="hm-sec">
      <Skeleton shape="line" style={{ width, height: 23 }} />
    </div>
  );
}
