// src/lib/venues/reads.ts
// Read models for venue pages and GET endpoints (venues spec §5).
import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { venueOwnerProfiles } from "@/lib/db/schema";

export async function getVenueProfile(
  ownerId: string,
): Promise<{ businessName: string; contactPhone: string } | null> {
  const [row] = await db
    .select({
      businessName: venueOwnerProfiles.businessName,
      contactPhone: venueOwnerProfiles.contactPhone,
    })
    .from(venueOwnerProfiles)
    .where(eq(venueOwnerProfiles.profileId, ownerId));
  return row ?? null;
}
