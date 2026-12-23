"use client";

import { useParams } from "next/navigation";
import { PageTopbar } from "@/components/booking/page-topbar";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SkeletonSpots } from "@/components/ui/spots";

// The shape of ManageRequests with one request. In the browser, because a loading screen
// gets no params and Back needs the game's id.
export default function Loading() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="v1-scroll">
      <PageTopbar title="Manage requests" backHref={`/app/games/${id}`} />
      <div className="v1-topbar-sub">
        <SkeletonText width="70%" />
      </div>

      <div className="v1-sumcard">
        <div className="v1-sumcard-top">
          <div>
            <div className="v1-sumcard-big">
              <SkeletonText width={150} />
            </div>
            <div className="v1-sumcard-sub">
              <SkeletonText width={80} />
            </div>
          </div>
          <Skeleton style={{ width: 52, height: 23, borderRadius: 6 }} />
        </div>
        <SkeletonSpots />
      </div>

      <SectionHead title="Pending requests" />
      <div className="v1-rows">
        <div className="v1-req">
          <div className="v1-req-head">
            <Person />
          </div>
          <div className="v1-req-actions">
            <Skeleton style={{ height: 40, borderRadius: 12 }} />
            <Skeleton style={{ height: 40, borderRadius: 12 }} />
          </div>
        </div>
      </div>

      <SectionHead title="Confirmed" />
      <div className="v1-rows">
        <div className="v1-conf">
          <Person organizer />
        </div>
      </div>
    </div>
  );
}

const SectionHead = ({ title }: { title: string }) => (
  <div className="hm-sec">
    <h2 className="hm-sec-title">{title}</h2>
  </div>
);

const Person = ({ organizer }: { organizer?: boolean }) => (
  <>
    <Skeleton shape="circle" style={{ width: 42, height: 42 }} />
    <div className="v1-req-body">
      <div className="v1-req-name">
        <SkeletonText width="45%" />
      </div>
      <div className="v1-req-sub">
        {organizer ? (
          <span className="v1-host-role">
            <SkeletonText width={70} />
          </span>
        ) : (
          <SkeletonText width="65%" />
        )}
      </div>
    </div>
  </>
);
