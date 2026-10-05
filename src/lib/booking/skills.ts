// src/lib/booking/skills.ts
// D10: the request flow may save the player's level for the game's sport. Advisory only;
// nothing reads it as a gate.
import "server-only";
import { eq } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { db } from "@/lib/db/client";
import { clientSportSkills, sports } from "@/lib/db/schema";
import { BookingError } from "./errors";
import type { SkillLevel, SportKey } from "./types";

export async function setSportSkill(
  profileId: string,
  sport: SportKey,
  level: SkillLevel,
  now: Date = new Date(),
): Promise<{ sport: SportKey; level: SkillLevel }> {
  await ensureClientProfile(profileId); // client_sport_skills references client_profiles
  const [s] = await db.select({ id: sports.id }).from(sports).where(eq(sports.key, sport));
  if (!s) throw new BookingError("INVALID_INPUT");
  await db
    .insert(clientSportSkills)
    .values({ profileId, sportId: s.id, skillLevel: level })
    .onConflictDoUpdate({
      target: [clientSportSkills.profileId, clientSportSkills.sportId],
      set: { skillLevel: level, updatedAt: now },
    });
  return { sport, level };
}
