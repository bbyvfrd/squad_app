"use client";

import { useSearchParams } from "next/navigation";
import { PageTopbar } from "@/components/booking/page-topbar";
import { SkeletonField, SkeletonSportGrid } from "@/components/booking/skeleton-field";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { idSchema } from "@/lib/booking/schemas";

// The shape of CreateGameForm. In the browser, because a loading screen gets no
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
      <div className="v1-form">
        <SkeletonField name="sport" label="Sport" required>
          <SkeletonSportGrid />
        </SkeletonField>
        <SkeletonField name="title" label="Title" required />
        <SkeletonField name="date" label="Date" required />
        <div className="v1-two">
          <SkeletonField name="start" label="Start time" required />
          <SkeletonField name="end" label="End time" />
        </div>
        <SkeletonField name="capacity" label="Capacity" required height={54} />
        <SkeletonField name="location" label="Location" height={62} />
        <SkeletonField name="level" label="Skill level" height={80} />
        <SkeletonField name="notes" label="Notes" height={102} />
      </div>
      <div className="v1-formfoot">
        <Skeleton className="block" style={{ height: 52, borderRadius: 14 }} />
      </div>
    </div>
  );
}
