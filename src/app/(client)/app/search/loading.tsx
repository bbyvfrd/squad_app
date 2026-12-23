"use client";

import { useSearchParams } from "next/navigation";
import { SkeletonCard } from "@/components/booking/skeleton-card";
import { SearchStart } from "@/components/search/search-parts";
import { VenueSkeleton } from "@/components/venues/venue-skeleton";
import { readSearch } from "@/lib/search/address";

// In the browser, because a loading screen gets no searchParams. Without a text there is
// nothing to wait for: the screen is already the one that is coming.
export default function Loading() {
  if (!readSearch(useSearchParams()).q) return <SearchStart />;
  return (
    <div aria-busy="true">
      <div className="se-group">
        <div className="v1-listhead">
          <h2 className="v1-listhead-title">Games</h2>
        </div>
        <div className="v1-list">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
      <div className="v1-listhead">
        <h2 className="v1-listhead-title">Venues</h2>
      </div>
      <div className="v1-list">
        <VenueSkeleton />
        <VenueSkeleton />
      </div>
    </div>
  );
}
