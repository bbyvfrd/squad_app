// src/lib/profile/writes.ts
// The write behind Profile and PATCH /me/profile. Levels have their own write
// (lib/booking/skills.ts). `profileId` MUST come from the verified session.
import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { BookingError } from "@/lib/booking/errors";
import { db } from "@/lib/db/client";
import { clientSports, profiles, sports } from "@/lib/db/schema";
import { findCityId } from "@/lib/venues/cities";
import { discardPhoto } from "./photo-files";
import { lockPhoto } from "./photos";
import type { ProfileChange } from "./schemas";

// Changes what is sent, all of it or nothing: a city or sports left out stay, a null city is
// cleared, sports sent replace the saved ones, and an avatar takes the place of a photo.
// Throws WRONG_ACCOUNT_TYPE for a venue account.
export async function updateProfile(
  profileId: string,
  { name, city, sports: picked, avatar }: ProfileChange,
  now: Date = new Date(),
): Promise<void> {
  await ensureClientProfile(profileId);
  const cityId = typeof city === "string" ? await findCityId(db, city) : city;
  if (city && cityId === null) throw new BookingError("INVALID_INPUT");
  const photo = await db.transaction(async (tx) => {
    const had = avatar === undefined ? null : await lockPhoto(tx, profileId);
    // First, and also with nothing to change in it: the row lock makes two saves of the same
    // account take turns, so the sports are one save's or the other's and never a mix.
    await tx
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
        avatar,
        photoId: avatar === undefined ? undefined : null,
        updatedAt: now,
      })
      .where(eq(profiles.id, profileId));
    if (!picked) return had;
    await tx.delete(clientSports).where(eq(clientSports.profileId, profileId));
    if (picked.length === 0) return had;
    await tx.insert(clientSports).select(
      tx
        .select({
          profileId: sql<string>`${profileId}::uuid`.as("profile_id"),
          sportId: sports.id,
          createdAt: sql<Date>`now()`.as("created_at"),
        })
        .from(sports)
        .where(inArray(sports.key, picked)),
    );
    return had;
  });
  if (photo) await discardPhoto(profileId, photo);
}
