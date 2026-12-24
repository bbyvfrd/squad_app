// src/lib/booking/participations.ts
// Request, decide, cancel (spec §4). Each runs in one transaction that first locks the
// game row (lockGameFacts), then re-reads the participation, applies the pure guard and
// writes. uq_participation backstops a double tap that slips past the lock.
import "server-only";
import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { clientSportSkills, games, participations, profiles } from "@/lib/db/schema";
import { BookingError } from "./errors";
import { lockGameFacts, pendingInOrder, type Tx } from "./facts";
import { checkAction, checkRequest, spotsLeft, type ParticipationFacts } from "./rules";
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

// On a full game the request goes on the waitlist, and the answer has its place there.
export async function requestSpot(
  playerId: string,
  gameId: string,
  now: Date = new Date(),
  note: string | null = null,
): Promise<{ id: string; status: "requested"; waitlistPosition: number | null }> {
  await ensureClientProfile(playerId);
  try {
    return await db.transaction(async (tx) => {
      const requested = async (id: string) => ({
        id,
        status: "requested" as const,
        waitlistPosition:
          spotsLeft(game) === 0 ? (await pendingInOrder(tx, gameId)).indexOf(id) + 1 : null,
      });
      const game = await lockGameFacts(tx, gameId);
      const existing = await readParticipation(
        tx,
        and(eq(participations.gameId, gameId), eq(participations.playerId, playerId)),
      );
      checkRequest(game, existing ?? null, playerId, now);
      if (existing) {
        // D4: only the player's own cancel reaches here; reopen the same row.
        // The note goes with the request, so the old one never stands for the new.
        await tx
          .update(participations)
          .set({
            status: "requested",
            cancelledBy: null,
            note,
            changedFrom: null,
            requestedAt: now,
            decidedAt: null,
            updatedAt: now,
          })
          .where(eq(participations.id, existing.id));
        return requested(existing.id);
      }
      const id = newId();
      await tx
        .insert(participations)
        .values({ id, gameId, playerId, status: "requested", note, requestedAt: now });
      return requested(id);
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new BookingError("ALREADY_REQUESTED");
    throw err;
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
      .set({
        ...next,
        updatedAt: now,
        ...(decided ? { decidedAt: now } : {}),
        // whoever is out has nothing left to be shown
        ...(action === "approve" ? {} : { changedFrom: null }),
      })
      .where(eq(participations.id, participationId));
    return { id: participationId, ...next };
  });
}

// The player saw the new time or place. Only the change they name: a newer one, made while
// they were reading, stays to be shown.
export async function markChangeSeen(
  actorId: string,
  participationId: string,
  changedAt: string,
): Promise<{ id: string; status: ParticipationStatus; cancelledBy: Actor | null }> {
  const [p] = await db
    .select({
      playerId: participations.playerId,
      status: participations.status,
      cancelledBy: participations.cancelledBy,
    })
    .from(participations)
    .where(eq(participations.id, participationId));
  if (!p) throw new BookingError("NOT_FOUND");
  if (p.playerId !== actorId) throw new BookingError("FORBIDDEN");
  await db
    .update(participations)
    .set({ changedFrom: null })
    .where(
      and(
        eq(participations.id, participationId),
        sql`${participations.changedFrom} ->> 'at' = ${changedAt}`,
      ),
    );
  return { id: participationId, status: p.status, cancelledBy: p.cancelledBy };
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
      note: participations.note,
      changedFrom: participations.changedFrom,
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
    note: r.note,
    changeUnseen: r.changedFrom !== null,
    requestedAt: r.requestedAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
  }));
}
