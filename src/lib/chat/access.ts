// The one check in front of every chat read and write. RLS does nothing here: the app
// connects as the owner of the tables.
import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import type { Tx } from "@/lib/booking/facts";
import { gameChats, games, participations } from "@/lib/db/schema";
import { ChatError } from "./errors";

export type ChatFacts = {
  organizerId: string;
  startsAt: Date;
  endsAt: Date | null;
  lastChange: number; // 0 before the first message
};

// The chat, for its organizer or a player with a confirmed spot now. Everyone else gets an
// error, so someone who left or was removed loses it at once.
export async function chatFor(
  q: Pick<Tx, "select">,
  viewerId: string,
  gameId: string,
): Promise<ChatFacts> {
  const [chat] = await q
    .select({
      organizerId: games.organizerId,
      startsAt: games.startsAt,
      endsAt: games.endsAt,
      lastChange: gameChats.lastChange,
      spot: participations.id,
    })
    .from(games)
    .leftJoin(gameChats, eq(gameChats.gameId, games.id))
    .leftJoin(
      participations,
      and(
        eq(participations.gameId, games.id),
        eq(participations.playerId, viewerId),
        eq(participations.status, "approved"),
      ),
    )
    .where(and(eq(games.id, gameId), isNull(games.deletedAt)));
  if (!chat) throw new ChatError("NOT_FOUND");
  const { spot, lastChange, ...game } = chat;
  if (game.organizerId !== viewerId && !spot) throw new ChatError("NOT_IN_GAME");
  return { ...game, lastChange: lastChange ?? 0 };
}
