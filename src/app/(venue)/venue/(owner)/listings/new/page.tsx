import { ListingForm } from "@/components/venues/listing-form";
import { requireOwner } from "@/lib/auth/guards";
import { getVenueProfile, listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export default async function NewListingPage() {
  const user = await requireOwner();
  const [cities, profile] = await Promise.all([listCities(), getVenueProfile(user.id)]);
  return <ListingForm cities={cities} phone={profile?.contactPhone ?? ""} />;
}
