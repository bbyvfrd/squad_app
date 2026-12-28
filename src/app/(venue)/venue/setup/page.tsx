import type { Metadata } from "next";
import { VenueSetupForm } from "@/components/venues/venue-setup-form";
import { requireUndecided } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Set up your venue account" };
export const dynamic = "force-dynamic";

export default async function VenueSetupPage() {
  await requireUndecided();
  return <VenueSetupForm />;
}
