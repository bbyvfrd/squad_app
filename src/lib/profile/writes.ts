// src/lib/profile/writes.ts
// The write behind Profile and PATCH /me/profile. Levels have their own write
// (lib/booking/skills.ts). `profileId` MUST come from the verified session.
import "server-only";
import { eq, sql } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { BookingError } from "@/lib/booking/errors";
import { db } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";
import { findCityId } from "@/lib/venues/cities";
import type { ProfileChange } from "./schemas";

// Changes what is sent: a city left out stays, a null one is cleared. Throws
// WRONG_ACCOUNT_TYPE for a venue account.
export async function updateProfile(
  profileId: string,
  { name, city }: ProfileChange,
  now: Date = new Date(),
): Promise<void> {
  await ensureClientProfile(profileId);
  const cityId = typeof city === "string" ? await findCityId(db, city) : city;
  if (city && cityId === null) throw new BookingError("INVALID_INPUT");
  await db
    .update(profiles)
    .set({
      fullName: name,
      // Other people see the display name when there is one. It gets the new name too, so
      // the two never disagree. An account without one stays without.
      displayName:
        name === undefined
          ? undefined
          : sql`case when ${profiles.displayName} is not null then ${name} end`,
      cityId,
      updatedAt: now,
    })
    .where(eq(profiles.id, profileId));
}
