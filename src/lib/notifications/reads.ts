// src/lib/notifications/reads.ts
// What a person was told. `profileId` MUST come from the verified session: the lists are
// private.
import "server-only";
import { and, count, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import { nameOf } from "@/lib/booking/reads";
import type { SportKey } from "@/lib/booking/types";
import { db } from "@/lib/db/client";
import { games, notifications, profiles, sports, venues } from "@/lib/db/schema";
import { describe } from "./text";
import { LIST_SIZE, NOTIFICATION_KINDS, type NotificationItem } from "./types";

// A kind this release doesn't know, saved by a newer one, is left out everywhere.
const shown = and(inArray(notifications.kind, [...NOTIFICATION_KINDS]), isNull(games.deletedAt));

// Newest first.
export async function readItems(
  where: SQL | undefined,
  limit: number,
  now: Date,
): Promise<(NotificationItem & { profileId: string; startsAt: Date; endsAt: Date | null })[]> {
  const rows = await db
    .select({
      id: notifications.id,
      profileId: notifications.profileId,
      kind: notifications.kind,
      createdAt: notifications.createdAt,
      readAt: notifications.readAt,
      gameId: games.id,
      gameTitle: games.title,
      startsAt: games.startsAt,
      endsAt: games.endsAt,
      locationText: games.locationText,
      venueName: venues.name,
      sport: sports.key,
      actor: { fullName: profiles.fullName, displayName: profiles.displayName },
    })
    .from(notifications)
    .innerJoin(games, eq(games.id, notifications.gameId))
    .innerJoin(sports, eq(sports.id, games.sportId))
    // live venues only: a removed listing leaves the game its saved place text
    .leftJoin(venues, and(eq(venues.id, games.venueId), isNull(venues.deletedAt)))
    .leftJoin(profiles, eq(profiles.id, notifications.actorId))
    .where(and(where, shown))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);
  return rows.map((r) => {
    const kind = r.kind as NotificationItem["kind"];
    const words = describe(
      {
        kind,
        gameId: r.gameId,
        gameTitle: r.gameTitle,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt?.toISOString() ?? null,
        place: r.venueName ?? r.locationText,
        actor: r.actor ? nameOf(r.actor) : null,
      },
      now.toISOString(),
    );
    return {
      id: r.id,
      kind,
      ...words,
      sport: r.sport as SportKey,
      createdAt: r.createdAt.toISOString(),
      unread: r.readAt === null,
      profileId: r.profileId,
      startsAt: r.startsAt,
      endsAt: r.endsAt,
    };
  });
}

export async function listNotifications(
  profileId: string,
  now: Date = new Date(),
): Promise<NotificationItem[]> {
  const items = await readItems(eq(notifications.profileId, profileId), LIST_SIZE, now);
  return items.map(({ profileId: _owner, startsAt: _start, endsAt: _end, ...item }) => item);
}

export async function countUnread(profileIds: string[]): Promise<Map<string, number>> {
  if (profileIds.length === 0) return new Map();
  const rows = await db
    .select({ profileId: notifications.profileId, n: count() })
    .from(notifications)
    .innerJoin(games, eq(games.id, notifications.gameId))
    .where(and(inArray(notifications.profileId, profileIds), isNull(notifications.readAt), shown))
    .groupBy(notifications.profileId);
  return new Map(rows.map((r) => [r.profileId, r.n]));
}
