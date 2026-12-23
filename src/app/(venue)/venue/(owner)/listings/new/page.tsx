import { ListingForm } from "@/components/venues/listing-form";
import { requireUser } from "@/lib/auth/session";
import { getVenueProfile, listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export default async function NewListingPage() {
  const user = await requireUser();
  const [cities, profile] = await Promise.all([listCities(), getVenueProfile(user.id)]);
  return <ListingForm cities={cities} phone={profile?.contactPhone ?? ""} />;
}
