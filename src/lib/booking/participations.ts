// src/lib/booking/participations.ts
// Request, decide, cancel (spec §4). Each runs in one transaction that first locks the
// game row (lockGameFacts), then re-reads the participation, applies the pure guard and
// writes. uq_participation backstops a double tap that slips past the lock.
import "server-only";
import { and, asc, eq, isNull, type SQL } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { clientSportSkills, games, participations, profiles } from "@/lib/db/schema";
import { markRead, notify } from "@/lib/notifications/notify";
import { isBlockedBetween } from "@/lib/safety/blocked";
import { BookingError } from "./errors";
import { lockGameFacts, type Tx } from "./facts";
import { checkAction, checkRequest, type ParticipationFacts } from "./rules";
import type { Actor, ParticipationAction, ParticipationStatus, RequestRow } from "./types";

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

async function readParticipation(
  tx: Tx,
  where: SQL | undefined,
): Promise<(ParticipationFacts & { id: string; gameId: string }) | undefined> {
  const [p] = await tx
    .select({
      id: participations.id,
      gameId: participations.gameId,
      playerId: participations.playerId,
      status: participations.status,
      cancelledBy: participations.cancelledBy,
    })
    .from(participations)
    .where(where);
  return p;
}

export async function requestSpot(
  playerId: string,
  gameId: string,
  now: Date = new Date(),
): Promise<{ id: string; status: "requested" }> {
  await ensureClientProfile(playerId);
  try {
    return await db.transaction(async (tx) => {
      const game = await lockGameFacts(tx, gameId);
      // The same answer as for a game that isn't there: nobody is told that they are blocked.
      if (await isBlockedBetween(tx, playerId, game.organizerId)) {
        throw new BookingError("NOT_FOUND");
      }
      const existing = await readParticipation(
        tx,
        and(eq(participations.gameId, gameId), eq(participations.playerId, playerId)),
      );
      checkRequest(game, existing ?? null, playerId, now);
      const asked = { kind: "spot_requested", gameId, actorId: playerId, now } as const;
      await notify(tx, { ...asked, to: game.organizerId });
      if (existing) {
        // D4: only the player's own cancel reaches here; reopen the same row.
        await tx
          .update(participations)
          .set({
            status: "requested",
            cancelledBy: null,
            requestedAt: now,
            decidedAt: null,
            updatedAt: now,
          })
          .where(eq(participations.id, existing.id));
        return { id: existing.id, status: "requested" as const };
      }
      const id = newId();
      await tx
        .insert(participations)
        .values({ id, gameId, playerId, status: "requested", requestedAt: now });
      return { id, status: "requested" as const };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new BookingError("ALREADY_REQUESTED");
    throw err;
  }
}

const TOLD = {
  approve: "spot_approved",
  decline: "spot_declined",
  remove: "spot_removed",
} as const;

// Who hears about an action: the player about the organizer's, the organizer about a lost
// player. A request taken back before an answer is no news. Either way the request is dealt
// with, so it stops counting as unread.
async function tellAbout(
  tx: Tx,
  action: ParticipationAction,
  { gameId, playerId, status }: ParticipationFacts & { gameId: string },
  organizerId: string,
  now: Date,
): Promise<void> {
  const about = { gameId, now };
  await markRead(tx, { ...about, kind: "spot_requested", of: organizerId, actorId: playerId });
  if (action !== "cancel") {
    await notify(tx, { ...about, kind: TOLD[action], to: playerId, actorId: organizerId });
  } else if (status === "approved") {
    await notify(tx, { ...about, kind: "player_left", to: organizerId, actorId: playerId });
  }
}

export async function actOnParticipation(
  actorId: string,
  participationId: string,
  action: ParticipationAction,
  now: Date = new Date(),
): Promise<{ id: string; status: ParticipationStatus; cancelledBy: Actor | null }> {
  return db.transaction(async (tx) => {
    const found = await readParticipation(tx, eq(participations.id, participationId));
    if (!found) throw new BookingError("NOT_FOUND");
    const game = await lockGameFacts(tx, found.gameId);
    // Re-read under the game lock so a concurrent decision is seen.
    const p = (await readParticipation(tx, eq(participations.id, participationId)))!;
    const next = checkAction(action, game, p, actorId, now);
    const decided = action !== "cancel";
    await tx
      .update(participations)
      .set({ ...next, updatedAt: now, ...(decided ? { decidedAt: now } : {}) })
      .where(eq(participations.id, participationId));
    await tellAbout(tx, action, p, game.organizerId, now);
    return { id: participationId, ...next };
  });
}

export async function listRequestsForOrganizer(
  organizerId: string,
  gameId: string,
): Promise<RequestRow[]> {
  const [g] = await db
    .select({ organizerId: games.organizerId, sportId: games.sportId })
    .from(games)
    .where(and(eq(games.id, gameId), isNull(games.deletedAt)));
  if (!g) throw new BookingError("NOT_FOUND");
  if (g.organizerId !== organizerId) throw new BookingError("FORBIDDEN");

  const rows = await db
    .select({
      id: participations.id,
      playerId: participations.playerId,
      status: participations.status,
      cancelledBy: participations.cancelledBy,
      requestedAt: participations.requestedAt,
      decidedAt: participations.decidedAt,
      fullName: profiles.fullName,
      displayName: profiles.displayName,
      level: clientSportSkills.skillLevel,
    })
    .from(participations)
    .innerJoin(profiles, eq(profiles.id, participations.playerId))
    .leftJoin(
      clientSportSkills,
      and(
        eq(clientSportSkills.profileId, participations.playerId),
        eq(clientSportSkills.sportId, g.sportId),
      ),
    )
    .where(eq(participations.gameId, gameId))
    .orderBy(asc(participations.requestedAt), asc(participations.id));

  return rows.map((r) => ({
    id: r.id,
    player: { id: r.playerId, name: r.displayName?.trim() || r.fullName },
    isOrganizer: r.playerId === g.organizerId,
    status: r.status,
    cancelledBy: r.cancelledBy,
    level: r.level,
    requestedAt: r.requestedAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
  }));
}
