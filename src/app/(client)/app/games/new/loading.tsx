"use client";

import { useSearchParams } from "next/navigation";
import { GameFormSkeleton } from "@/components/booking/game-form-skeleton";
import { PageTopbar } from "@/components/booking/page-topbar";
import { SkeletonText } from "@/components/ui/skeleton";
import { idSchema } from "@/lib/booking/schemas";

// In the browser, because a loading screen gets no
// searchParams and Back leads to where the form was opened from.
export default function Loading() {
  const params = useSearchParams();
  const again = idSchema.safeParse(params.get("again")).data;
  const venue = idSchema.safeParse(params.get("venue")).data;
  return (
    <div className="v1-scroll">
      {again ? (
        <>
          <PageTopbar title="Create game" backHref={`/app/games/${again}`} returns />
          <div className="v1-topbar-sub">
            <SkeletonText width="70%" />
          </div>
        </>
      ) : (
        <PageTopbar title="Create game" backHref={venue ? `/app/venues/${venue}` : "/app"} />
      )}
      <GameFormSkeleton />
    </div>
  );
}
