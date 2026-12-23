import { Skeleton } from "@/components/ui/skeleton";

// Port of SkeletonCard (design-handoff/core-loop): the shape of a loading GameCard.
export function SkeletonCard() {
  return (
    <div className="v1-skel">
      <div className="v1-skel-row">
        <Skeleton style={{ width: 44, height: 44, borderRadius: 12 }} />
        <div className="v1-skel-col">
          <Skeleton shape="line" style={{ width: "62%", height: 14 }} />
          <Skeleton shape="line" style={{ width: "44%" }} />
        </div>
        <Skeleton style={{ width: 52, height: 22, borderRadius: 6 }} />
      </div>
      <Skeleton shape="line" style={{ width: "50%" }} />
      <Skeleton style={{ width: "100%", height: 6, borderRadius: 99 }} />
      <div className="v1-skel-row">
        <Skeleton shape="circle" style={{ width: 31, height: 31 }} />
        <Skeleton shape="line" style={{ width: 70 }} />
      </div>
    </div>
  );
}
