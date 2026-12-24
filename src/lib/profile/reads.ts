// src/lib/profile/reads.ts
// The read behind the Profile tab and GET /me/profile. It takes the signed-in user, never
// an id from a request: a profile is private to its owner. It writes nothing.
import "server-only";
import { and, asc, count, desc, eq, isNull, lte, max, ne } from "drizzle-orm";
import { AuthError } from "@/lib/auth/errors";
import type { AuthUser } from "@/lib/auth/types";
import { nameOf } from "@/lib/booking/reads";
import { SPORT_KEYS, type SkillLevel, type SportKey } from "@/lib/booking/types";
import { db } from "@/lib/db/client";
import {
  cities,
  clientSports,
  clientSportSkills,
  games,
  participations,
  profiles,
  sports,
} from "@/lib/db/schema";
import { avatarOf, pictureOf } from "./avatars";
import type { Profile, ProfileStats } from "./types";

export async function getProfile(user: AuthUser, now: Date = new Date()): Promise<Profile> {
  const [[row], favorites, levels, stats] = await Promise.all([
    db
      .select({
        fullName: profiles.fullName,
        displayName: profiles.displayName,
        avatar: profiles.avatar,
        photoId: profiles.photoId,
        accountType: profiles.accountType,
        city: { key: cities.key, name: cities.name },
      })
      .from(profiles)
      .leftJoin(cities, eq(cities.id, profiles.cityId))
      .where(eq(profiles.id, user.id)),
    getMySports(user.id),
    readLevels(user.id),
    readStats(user.id, now),
  ]);
  if (!row) throw new AuthError("UNAUTHORIZED", 401); // the account is gone, its token is not
  // An undecided account (null) reads as a player with nothing yet: only a write settles it.
  if (row.accountType === "venue") throw new AuthError("WRONG_ACCOUNT_TYPE", 403);
  return {
    name: nameOf(row),
    picture: pictureOf(user.id, row, "large"),
    avatar: avatarOf(user.id, row.avatar),
    hasPhoto: row.photoId !== null,
    email: user.email,
    city: row.city,
    sports: favorites,
    levels,
    stats,
  };
}

// The sports a player picked to see first. Home reads it on its own.
export async function getMySports(profileId: string): Promise<SportKey[]> {
  const rows = await db
    .select({ sport: sports.key })
    .from(clientSports)
    .innerJoin(sports, eq(sports.id, clientSports.sportId))
    .where(eq(clientSports.profileId, profileId));
  const saved = new Set(rows.map((r) => r.sport));
  return SPORT_KEYS.filter((k) => saved.has(k));
}

async function readLevels(profileId: string): Promise<Profile["levels"]> {
  const rows = await db
    .select({ sport: sports.key, level: clientSportSkills.skillLevel })
    .from(clientSportSkills)
    .innerJoin(sports, eq(sports.id, clientSportSkills.sportId))
    .where(eq(clientSportSkills.profileId, profileId));
  const saved = new Map(rows.map((r) => [r.sport, r.level]));
  return Object.fromEntries(SPORT_KEYS.map((k) => [k, saved.get(k) ?? null])) as Record<
    SportKey,
    SkillLevel | null
  >;
}

async function readStats(profileId: string, now: Date): Promise<ProfileStats> {
  const happened = and(
    lte(games.startsAt, now),
    ne(games.status, "cancelled"),
    isNull(games.deletedAt),
  );
  const [bySport, [hosted]] = await Promise.all([
    // Hosted games are in here too: the organizer holds a confirmed spot. Most played
    // first, and of two equal sports the one played last.
    db
      .select({ sport: sports.key, n: count() })
      .from(participations)
      .innerJoin(games, eq(games.id, participations.gameId))
      .innerJoin(sports, eq(sports.id, games.sportId))
      .where(
        and(
          eq(participations.playerId, profileId),
          eq(participations.status, "approved"),
          happened,
        ),
      )
      .groupBy(sports.id)
      .orderBy(desc(count()), desc(max(games.startsAt)), asc(sports.id)),
    db
      .select({ n: count() })
      .from(games)
      .where(and(eq(games.organizerId, profileId), happened)),
  ]);
  return {
    played: bySport.reduce((sum, s) => sum + s.n, 0),
    hosted: hosted.n,
    mostPlayed: (bySport[0]?.sport as SportKey | undefined) ?? null,
  };
}
