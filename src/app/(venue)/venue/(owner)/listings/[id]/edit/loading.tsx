"use client";

import { useSearchParams } from "next/navigation";
import { ListingFormSkeleton } from "@/components/venues/listing-form-skeleton";
import { VenueViewSkeleton } from "@/components/venues/venue-view-skeleton";

// The page opens on the form or the preview, as ?view= says. In the browser, because a
// loading screen gets no searchParams.
export default function Loading() {
  return useSearchParams().get("view") === "preview" ? (
    <VenueViewSkeleton backHref="/venue" preview />
  ) : (
    <ListingFormSkeleton editing />
  );
}
