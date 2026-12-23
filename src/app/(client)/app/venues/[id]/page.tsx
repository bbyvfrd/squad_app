import { notFound } from "next/navigation";
import { VenueView } from "@/components/venues/venue-view";
import { requireUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/booking/schemas";
import { isVenueError } from "@/lib/venues/errors";
import { getVenue } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export default async function VenuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  await requireUser();
  const venue = await getVenue(id).catch((e: unknown) => {
    if (isVenueError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  return <VenueView venue={venue} backHref="/app/venues" />;
}
