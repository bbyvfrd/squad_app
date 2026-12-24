"use client";

import { useParams } from "next/navigation";
import { PageTopbar } from "@/components/booking/page-topbar";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// The shape of ChatView with a few messages. In the browser, because a loading screen gets no
// params and Back needs the game's id.
export default function Loading() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="ch-screen">
      <div className="ch-head">
        <PageTopbar title="Game chat" backHref={`/app/games/${id}`} />
        <div className="v1-topbar-sub ch-sub">
          <SkeletonText width="60%" />
          <SkeletonText width="50%" />
        </div>
      </div>
      <div className="ch-list">
        <div className="ch-lines">
          <div className="ch-msg is-first">
            <Skeleton style={{ width: 210, height: 62, borderRadius: 18 }} />
          </div>
          <div className="ch-msg is-first is-mine">
            <Skeleton style={{ width: 170, height: 62, borderRadius: 18 }} />
          </div>
          <div className="ch-msg is-first">
            <Skeleton style={{ width: 240, height: 84, borderRadius: 18 }} />
          </div>
        </div>
      </div>
      <div className="ch-foot">
        <Skeleton style={{ height: 48, borderRadius: 24 }} />
      </div>
    </div>
  );
}
