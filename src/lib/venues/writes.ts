// src/lib/venues/writes.ts
// Venue writes (venues spec §3, §5). `profileId` MUST come from the verified session.
import "server-only";
import { claimAccountType } from "@/lib/auth/account";
import { db } from "@/lib/db/client";
import { venueOwnerProfiles } from "@/lib/db/schema";
import type { VenueProfileInput } from "./schemas";

// Venue setup: the account becomes a venue and gets its business details, or neither.
// Throws WRONG_ACCOUNT_TYPE for a player. A repeat keeps the first details, `existing`.
export async function createVenueProfile(
  profileId: string,
  input: VenueProfileInput,
): Promise<{ existing: boolean }> {
  return db.transaction(async (tx) => {
    await claimAccountType(tx, profileId, "venue");
    const inserted = await tx
      .insert(venueOwnerProfiles)
      .values({ profileId, ...input })
      .onConflictDoNothing()
      .returning({ id: venueOwnerProfiles.profileId });
    return { existing: inserted.length === 0 };
  });
}
