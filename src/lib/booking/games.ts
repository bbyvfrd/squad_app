// src/lib/booking/games.ts
import "server-only";
import { eq } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { games, participations, sports } from "@/lib/db/schema";
import { BookingError } from "./errors";
import { lockGameFacts } from "./facts";
import { checkCancelGame, checkSchedule } from "./rules";
import type { CreateGameInput } from "./schemas";

export async function createGame(
  organizerId: string,
  input: CreateGameInput,
  now: Date = new Date(),
): Promise<{ id: string }> {
  const startsAt = new Date(input.startsAt);
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  checkSchedule(startsAt, endsAt, now);
  await ensureClientProfile(organizerId);
  const [sport] = await db
    .select({ id: sports.id })
    .from(sports)
    .where(eq(sports.key, input.sport));
  if (!sport) throw new BookingError("INVALID_INPUT");

  const id = newId();
  await db.transaction(async (tx) => {
    await tx.insert(games).values({
      id,
      organizerId,
      sportId: sport.id,
      title: input.title,
      startsAt,
      endsAt,
      capacity: input.capacity,
      locationText: input.locationText,
      skillLevel: input.skillLevel,
      notes: input.notes,
    });
    // D9: the organizer takes a spot, so their confirmed participation is born with the game.
    await tx.insert(participations).values({
      id: newId(),
      gameId: id,
      playerId: organizerId,
      status: "approved",
      requestedAt: now,
      decidedAt: now,
    });
  });
  return { id };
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
  });
}
