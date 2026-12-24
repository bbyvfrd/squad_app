// src/lib/booking/games.ts
import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { games, participations, sports, venues } from "@/lib/db/schema";
import { notify } from "@/lib/notifications/notify";
import { findCityId } from "@/lib/venues/cities";
import { savedPlace } from "@/lib/venues/format";
import { BookingError } from "./errors";
import { lockGameFacts, type Tx } from "./facts";
import { checkCancelGame, checkSchedule } from "./rules";
import type { CreateGameInput } from "./schemas";
import type { ParticipationStatus } from "./types";

// The game a key already made, or null. Someone else's key gets the plain bad input
// error: it reveals none of that game's details (ids are readable by signed in users
// anyway).
async function replayOf(
  q: Pick<Tx, "select">,
  id: string,
  organizerId: string,
): Promise<{ id: string; existing: true } | null> {
  const [game] = await q
    .select({ organizerId: games.organizerId })
    .from(games)
    .where(eq(games.id, id));
  if (!game) return null;
  if (game.organizerId !== organizerId) throw new BookingError("INVALID_INPUT");
  return { id, existing: true };
}

// The listed venue a new game is at. FOR SHARE: removing it waits until the game is in.
async function liveVenue(tx: Tx, id: string) {
  const [venue] = await tx
    .select({ name: venues.name, address: venues.address, cityId: venues.cityId })
    .from(venues)
    .where(and(eq(venues.id, id), isNull(venues.deletedAt)))
    .for("share");
  if (!venue) throw new BookingError("VENUE_GONE");
  return venue;
}

// `idempotencyKey` (a UUID the caller keeps across retries) becomes the game's primary
// key, so the database itself refuses a second game for it.
export async function createGame(
  organizerId: string,
  input: CreateGameInput,
  idempotencyKey?: string,
  now: Date = new Date(),
): Promise<{ id: string; existing: boolean }> {
  const id = idempotencyKey?.toLowerCase() ?? newId(); // Postgres returns ids in lower case
  // Before the schedule check: a replay stays a replay after the start time has passed.
  if (idempotencyKey) {
    const replay = await replayOf(db, id, organizerId);
    if (replay) return replay;
  }
  const startsAt = new Date(input.startsAt);
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  checkSchedule(startsAt, endsAt, now);
  await ensureClientProfile(organizerId);
  const [sport] = await db
    .select({ id: sports.id })
    .from(sports)
    .where(eq(sports.key, input.sport));
  if (!sport) throw new BookingError("INVALID_INPUT");

  return db.transaction(async (tx) => {
    const venue = input.venueId ? await liveVenue(tx, input.venueId) : null;
    const typedCityId = input.city ? await findCityId(tx, input.city) : null;
    if (input.city && typedCityId === null) throw new BookingError("INVALID_INPUT");
    const inserted = await tx
      .insert(games)
      .values({
        id,
        organizerId,
        sportId: sport.id,
        title: input.title,
        startsAt,
        endsAt,
        capacity: input.capacity,
        venueId: input.venueId,
        cityId: venue ? venue.cityId : typedCityId,
        locationText: venue ? savedPlace(venue) : input.locationText,
        skillLevel: input.skillLevel,
        notes: input.notes,
      })
      .onConflictDoNothing({ target: games.id })
      .returning({ id: games.id });
    // A concurrent call with the same key won: the insert waited for it to commit.
    if (inserted.length === 0) {
      const replay = await replayOf(tx, id, organizerId);
      if (!replay) throw new Error("Conflicting game not found");
      return replay;
    }
    // D9: the organizer takes a spot, so their confirmed participation is born with the game.
    await tx.insert(participations).values({
      id: newId(),
      gameId: id,
      playerId: organizerId,
      status: "approved",
      requestedAt: now,
      decidedAt: now,
    });
    return { id, existing: false };
  });
}

// The ids of a game's players in these states, organizer included. For notify().
export async function playersOf(
  tx: Tx,
  gameId: string,
  statuses: ParticipationStatus[],
): Promise<string[]> {
  const rows = await tx
    .select({ id: participations.playerId })
    .from(participations)
    .where(and(eq(participations.gameId, gameId), inArray(participations.status, statuses)));
  return rows.map((r) => r.id);
}

export async function cancelGame(
  actorId: string,
  gameId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const game = await lockGameFacts(tx, gameId);
    checkCancelGame(game, actorId, now);
    await tx.update(games).set({ status: "cancelled", updatedAt: now }).where(eq(games.id, gameId));
    const players = await playersOf(tx, gameId, ["requested", "approved"]);
    await notify(tx, { kind: "game_cancelled", to: players, gameId, actorId, now });
  });
}
