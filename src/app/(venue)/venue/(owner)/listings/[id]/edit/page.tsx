import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/venues/listing-form";
import { requireOwner } from "@/lib/auth/guards";
import { idSchema } from "@/lib/booking/schemas";
import { isVenueError } from "@/lib/venues/errors";
import { getMyVenue, listCities } from "@/lib/venues/reads";

export const metadata: Metadata = { title: "Edit venue" };
export const dynamic = "force-dynamic";

export default async function EditListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const user = await requireOwner();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [cities, venue, { view }] = await Promise.all([
    listCities(),
    getMyVenue(user.id, id).catch((e: unknown) => {
      if (isVenueError(e) && e.code === "NOT_FOUND") notFound();
      throw e;
    }),
    searchParams,
  ]);
  return (
    <ListingForm
      cities={cities}
      phone={venue.phone}
      venue={venue}
      initialView={view === "preview" ? "preview" : "form"}
    />
  );
}
