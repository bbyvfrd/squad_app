// src/lib/booking/games.ts
import "server-only";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { takeAttempt } from "@/lib/auth/limits";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { games, participations, sports, venues } from "@/lib/db/schema";
import { notify } from "@/lib/notifications/notify";
import { changedSpotColumns, spotColumns } from "@/lib/places/columns";
import { findCityId } from "@/lib/venues/cities";
import { savedPlace } from "@/lib/venues/format";
import { BookingError } from "./errors";
import { lockGameFacts, type Tx } from "./facts";
import { readTerms } from "./reads";
import { checkCancelGame, checkEditGame, checkSchedule } from "./rules";
import type { CreateGameInput, EditGameInput, PlaceInput } from "./schemas";
import type { GameTerms, ParticipationStatus } from "./types";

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

// The listed venue a game is put at. FOR SHARE: removing it waits until the game is in.
async function liveVenue(tx: Tx, id: string) {
  const [venue] = await tx
    .select({
      name: venues.name,
      address: venues.address,
      cityId: venues.cityId,
      lat: venues.lat,
      lng: venues.lng,
      googlePlaceId: venues.googlePlaceId,
      googleSpotAt: venues.googleSpotAt,
    })
    .from(venues)
    .where(and(eq(venues.id, id), isNull(venues.deletedAt)))
    .for("share");
  if (!venue) throw new BookingError("VENUE_GONE");
  return venue;
}

// Where a game is, as its columns. All of them, so that nothing of an earlier place stays.
// `spot`: the columns of a typed place's own spot. A listed venue brings its own.
async function placeColumns<Spot>(tx: Tx, place: PlaceInput, spot: Spot) {
  if (place.venueId) {
    const { name, address, ...venue } = await liveVenue(tx, place.venueId);
    return { venueId: place.venueId, locationText: savedPlace({ name, address }), ...venue };
  }
  const cityId = place.city ? await findCityId(tx, place.city) : null;
  if (place.city && cityId === null) throw new BookingError("INVALID_INPUT");
  return { venueId: null, locationText: place.locationText, cityId, ...spot };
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
  await takeAttempt("game", organizerId);

  return db.transaction(async (tx) => {
    const place = await placeColumns(tx, input, spotColumns(input, now));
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
        ...place,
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

const sameTerms = (a: GameTerms, b: GameTerms) =>
  a.startsAt === b.startsAt && a.endsAt === b.endsAt && a.place === b.place;

// Everyone who has a spot or waits for one keeps it, and is shown what changed until they say
// they saw it. After several changes that is still the time and place they last knew, and
// after a change back there is nothing left to show.
async function noteChange(tx: Tx, gameId: string, was: GameTerms, is: GameTerms, now: Date) {
  const known = sql`coalesce(${participations.changedFrom}, ${JSON.stringify(was)}::jsonb) - 'at'`;
  const at = JSON.stringify({ at: now.toISOString() });
  await tx
    .update(participations)
    .set({
      changedFrom: sql`case when ${known} = ${JSON.stringify(is)}::jsonb then null else (${known}) || ${at}::jsonb end`,
    })
    .where(
      and(
        eq(participations.gameId, gameId),
        inArray(participations.status, ["requested", "approved"]),
        ne(
          participations.playerId,
          tx.select({ id: games.organizerId }).from(games).where(eq(games.id, gameId)),
        ),
      ),
    );
}

// Changes only the fields in `input`. Sending the same edit again changes nothing more.
export async function updateGame(
  actorId: string,
  gameId: string,
  input: EditGameInput,
  now: Date = new Date(),
): Promise<void> {
  await takeAttempt("gameEdit", actorId);
  await db.transaction(async (tx) => {
    const game = await lockGameFacts(tx, gameId);
    checkEditGame(game, input, actorId, now);
    const was = await readTerms(tx, gameId);
    const startsAt = new Date(input.startsAt ?? was.startsAt);
    const endsAt = input.endsAt === undefined ? was.endsAt : input.endsAt;
    checkSchedule(startsAt, endsAt ? new Date(endsAt) : null, now);
    await tx
      .update(games)
      .set({
        // drizzle leaves out a column that is undefined
        title: input.title,
        capacity: input.capacity,
        skillLevel: input.skillLevel,
        notes: input.notes,
        startsAt,
        endsAt: endsAt ? new Date(endsAt) : null,
        ...(input.place &&
          (await placeColumns(tx, input.place, changedSpotColumns(games, input.place, now)))),
        updatedAt: now,
      })
      .where(eq(games.id, gameId));
    const is = await readTerms(tx, gameId);
    if (sameTerms(was, is)) return;
    await noteChange(tx, gameId, was, is, now);
    const to = await playersOf(tx, gameId, ["requested", "approved"]);
    await notify(tx, { kind: "game_changed", to, gameId, actorId, now });
  });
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
