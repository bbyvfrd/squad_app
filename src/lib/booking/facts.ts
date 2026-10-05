// src/lib/booking/facts.ts
// The one place a core loop transaction takes its lock (spec §7). Locking the game row
// serializes every request, decision and cancel on that game, so the confirmed count
// read here cannot change under the caller before it writes.
import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";
import type { db } from "@/lib/db/client";
import { games, participations } from "@/lib/db/schema";
import { BookingError } from "./errors";
import type { GameFacts } from "./rules";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function lockGameFacts(
  tx: Tx,
  gameId: string,
): Promise<GameFacts & { sportId: number }> {
  const [g] = await tx
    .select({
      organizerId: games.organizerId,
      status: games.status,
      startsAt: games.startsAt,
      capacity: games.capacity,
      sportId: games.sportId,
    })
    .from(games)
    .where(and(eq(games.id, gameId), isNull(games.deletedAt)))
    .for("update");
  if (!g) throw new BookingError("NOT_FOUND");
  const [row] = await tx
    .select({ n: count() })
    .from(participations)
    .where(and(eq(participations.gameId, gameId), eq(participations.status, "approved")));
  return { ...g, confirmedCount: Number(row?.n ?? 0) };
}
