import { PageTopbar } from "@/components/booking/page-topbar";
import { SkeletonCard } from "@/components/booking/skeleton-card";
import { UrlMyGamesTabs } from "@/components/booking/url-my-games-tabs";

export default function Loading() {
  return (
    <div className="v1-scroll">
      <PageTopbar title="My games" backHref="/app" returns />
      <UrlMyGamesTabs />
      <div className="v1-list">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
