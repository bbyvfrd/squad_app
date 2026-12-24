import { PageTopbar } from "@/components/booking/page-topbar";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="v1-scroll">
      <PageTopbar title="Notifications" backHref="/app" />
      <div className="v1-opt nt-device">
        <Skeleton style={{ width: 40, height: 40, borderRadius: 12 }} />
        <div className="nt-device-body">
          <div className="v1-opt-title">
            <SkeletonText width="45%" />
          </div>
          <div className="v1-row-sub">
            <SkeletonText width="90%" />
            <SkeletonText width="40%" />
          </div>
        </div>
        <Skeleton style={{ width: 46, height: 26, borderRadius: 99 }} />
      </div>
      <div className="v1-rows">
        <Row />
        <Row />
        <Row />
      </div>
    </div>
  );
}

const Row = () => (
  <div className="v1-row is-static nt-row">
    <Skeleton style={{ width: 40, height: 40, borderRadius: 12 }} />
    <div className="v1-row-body">
      <div className="nt-title">
        <SkeletonText width="60%" />
      </div>
      <div className="v1-row-sub">
        <SkeletonText width="85%" />
      </div>
      <div className="nt-ago">
        <SkeletonText width={64} />
      </div>
    </div>
  </div>
);
