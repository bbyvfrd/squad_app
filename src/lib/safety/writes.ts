// src/lib/safety/writes.ts
// Block, unblock and report. The acting id MUST come from the verified session.
import "server-only";
import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { takeAttempt } from "@/lib/auth/limits";
import { isBookingError } from "@/lib/booking/errors";
import { actOnParticipation } from "@/lib/booking/participations";
import { nameOf } from "@/lib/booking/reads";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { blocks, games, participations, profiles, reports } from "@/lib/db/schema";
import { SafetyError } from "./errors";
import type { ReportInput } from "./schemas";
import type { BlockedPerson } from "./types";

// A player one can act on: someone else, whose account is still there.
async function requireOther(actorId: string, personId: string): Promise<void> {
  if (actorId === personId.toLowerCase()) throw new SafetyError("INVALID_INPUT");
  const [person] = await db
    .select({ type: profiles.accountType })
    .from(profiles)
    .where(and(eq(profiles.id, personId), isNull(profiles.deletedAt)));
  if (person?.type !== "player") throw new SafetyError("NOT_FOUND");
}

// Blocking also takes the person out of the blocker's upcoming games: they could no longer
// open them. The blocker's own spots in the other's games stay theirs to leave.
export async function blockPlayer(blockerId: string, personId: string): Promise<void> {
  await ensureClientProfile(blockerId);
  await requireOther(blockerId, personId);
  await db.insert(blocks).values({ blockerId, blockedId: personId }).onConflictDoNothing();
  const spots = await db
    .select({ id: participations.id, status: participations.status })
    .from(participations)
    .innerJoin(games, eq(games.id, participations.gameId))
    .where(
      and(
        eq(games.organizerId, blockerId),
        eq(games.status, "open"),
        isNull(games.deletedAt),
        gt(games.startsAt, new Date()),
        eq(participations.playerId, personId),
        inArray(participations.status, ["requested", "approved"]),
      ),
    );
  // Through the organizer's own actions, so that what follows a freed spot follows here too.
  for (const { id, status } of spots) {
    await actOnParticipation(blockerId, id, status === "approved" ? "remove" : "decline").catch(
      (err: unknown) => {
        if (!isBookingError(err)) throw err; // handled or started since: nothing left to do
      },
    );
  }
}

export async function unblockPlayer(blockerId: string, personId: string): Promise<void> {
  await db
    .delete(blocks)
    .where(and(eq(blocks.blockerId, blockerId), eq(blocks.blockedId, personId)));
}

// Only the people this account blocked. Nobody is told who blocked them.
export async function listBlocked(blockerId: string): Promise<BlockedPerson[]> {
  const rows = await db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      displayName: profiles.displayName,
      blockedAt: blocks.createdAt,
    })
    .from(blocks)
    .innerJoin(profiles, eq(profiles.id, blocks.blockedId))
    .where(eq(blocks.blockerId, blockerId))
    .orderBy(desc(blocks.createdAt), desc(profiles.id));
  return rows.map((r) => ({ id: r.id, name: nameOf(r), blockedAt: r.blockedAt.toISOString() }));
}

// A message as the server read it, never as the browser sent it.
export type ReportedMessage = { id: string; gameId: string; authorId: string; text: string };

export async function reportPlayer(
  reporterId: string,
  input: ReportInput,
  message?: ReportedMessage,
): Promise<{ id: string }> {
  await ensureClientProfile(reporterId);
  await requireOther(reporterId, input.playerId);
  if (message && message.authorId !== input.playerId) throw new SafetyError("INVALID_INPUT");
  const gameId = message?.gameId ?? input.gameId ?? null;
  if (gameId && !message) await requireInGame(input.playerId, gameId);
  await takeAttempt("report", reporterId);
  const id = newId();
  await db.insert(reports).values({
    id,
    reporterId,
    reportedId: input.playerId,
    gameId,
    messageId: message?.id,
    messageText: message?.text,
    reason: input.reason,
    details: input.details,
  });
  return { id };
}

// The game a report names must be one the person organizes or asked to play in.
async function requireInGame(personId: string, gameId: string): Promise<void> {
  const [game] = await db
    .select({ id: games.id })
    .from(games)
    .leftJoin(
      participations,
      and(eq(participations.gameId, games.id), eq(participations.playerId, personId)),
    )
    .where(
      and(
        eq(games.id, gameId),
        or(eq(games.organizerId, personId), eq(participations.playerId, personId)),
      ),
    );
  if (!game) throw new SafetyError("INVALID_INPUT");
}
