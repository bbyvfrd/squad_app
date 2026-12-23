import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { clientProfiles, profiles } from "@/lib/db/schema";
import { claimAccountType } from "./account";

// Makes the account a player and lazily creates the client-surface marker. Throws
// WRONG_ACCOUNT_TYPE for a venue account. Idempotent via the conditional claim and the
// PK (profile_id) + onConflictDoNothing.
// profileId MUST come from getCurrentUser().id, NEVER from request input: RLS does
// not enforce auth.uid() = profile_id over the Drizzle/postgres-js owner connection
// (spec §8), so the app layer is the sole guard.
export async function ensureClientProfile(profileId: string): Promise<void> {
  // Runs on every /app visit, so a settled player costs one read and no write.
  const [settled] = await db
    .select({ type: profiles.accountType })
    .from(profiles)
    .innerJoin(clientProfiles, eq(clientProfiles.profileId, profiles.id))
    .where(eq(profiles.id, profileId));
  if (settled?.type === "player") return;

  await db.transaction(async (tx) => {
    await claimAccountType(tx, profileId, "player");
    await tx.insert(clientProfiles).values({ profileId }).onConflictDoNothing();
  });
}
