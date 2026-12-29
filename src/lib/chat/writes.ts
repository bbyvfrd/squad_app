// Send, remove, mark as read. A change to a chat first takes its next number (nextChange),
// which locks the chat until the transaction ends. So changes commit in the order of their
// numbers, and an open chat that asks for what came after number N never misses one.
import "server-only";
import { and, count, eq, gt, sql } from "drizzle-orm";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import type { Tx } from "@/lib/booking/facts";
import { playersOf } from "@/lib/booking/games";
import { getPerson } from "@/lib/booking/reads";
import type { Person } from "@/lib/booking/types";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { gameChatReads, gameChats, gameMessages, games } from "@/lib/db/schema";
import { markRead as markNotificationRead, notify } from "@/lib/notifications/notify";
import { blockersOf } from "@/lib/safety/blocked";
import { chatFor } from "./access";
import { ChatError } from "./errors";
import { countUnread } from "./reads";
import { isClosed } from "./rules";
import type { ChatMessage } from "./types";

// More than a person types, few enough that nobody can flood a chat.
export const BURST = { messages: 10, seconds: 30 };

async function nextChange(tx: Tx, gameId: string): Promise<number> {
  // The game first, as deleting one does, so that the two can't wait for each other.
  await tx.select({ id: games.id }).from(games).where(eq(games.id, gameId)).for("key share");
  const [chat] = await tx
    .insert(gameChats)
    .values({ gameId, lastChange: 1 })
    .onConflictDoUpdate({
      target: gameChats.gameId,
      set: { lastChange: sql`${gameChats.lastChange} + 1` },
    })
    .returning({ change: gameChats.lastChange });
  return chat.change;
}

// `idempotencyKey` (a UUID the caller keeps across retries) becomes the message's id, so a
// message whose answer got lost is not there twice. `existing`: an earlier try had sent it.
export async function sendMessage(
  authorId: string,
  gameId: string,
  body: string,
  idempotencyKey?: string,
  now: Date = new Date(),
): Promise<{ message: ChatMessage; existing: boolean }> {
  const id = idempotencyKey?.toLowerCase() ?? newId(); // Postgres returns ids in lower case
  await ensureClientProfile(authorId); // not an account deleted a moment ago
  const author = await getPerson(authorId);
  return db.transaction(async (tx) => {
    const chat = await chatFor(tx, authorId, gameId);
    const seq = await nextChange(tx, gameId);
    const [sent] = await tx.select().from(gameMessages).where(eq(gameMessages.id, id));
    if (sent) {
      // someone else's key, or one from another chat, is only a bad key
      if (sent.authorId !== authorId || sent.gameId !== gameId) {
        throw new ChatError("INVALID_INPUT");
      }
      return { message: toSent(sent, author), existing: true };
    }
    if (isClosed(chat, now)) throw new ChatError("CHAT_CLOSED");
    const [recent] = await tx
      .select({ n: count() })
      .from(gameMessages)
      .where(
        and(
          eq(gameMessages.gameId, gameId),
          eq(gameMessages.authorId, authorId),
          gt(gameMessages.createdAt, new Date(now.getTime() - BURST.seconds * 1000)),
        ),
      );
    if (recent.n >= BURST.messages) throw new ChatError("TOO_FAST");

    const [added] = await tx
      .insert(gameMessages)
      .values({ id, gameId, authorId, body, seq, change: seq, createdAt: now })
      .onConflictDoNothing({ target: gameMessages.id })
      .returning();
    // the same key was used in another chat at this very moment
    if (!added) throw new ChatError("INVALID_INPUT");
    // not those who blocked the author: they don't see it (reads.ts)
    const blockers = await blockersOf(tx, authorId);
    const to = (await playersOf(tx, gameId, ["approved"])).filter(
      (player) => player === chat.organizerId || !blockers.includes(player),
    );
    await notify(tx, { kind: "chat_message", to, gameId, actorId: authorId, now });
    return { message: toSent(added, author), existing: false };
  });
}

const toSent = (m: typeof gameMessages.$inferSelect, author: Person): ChatMessage => ({
  id: m.id,
  seq: m.seq,
  author,
  body: m.removedBy ? null : m.body,
  sentAt: m.createdAt.toISOString(),
  removedBy: m.removedBy,
});

// The author takes back their own message, and the organizer any message in their game. Both
// can do it after they left or the chat closed. Everyone else hears that there is no such
// message.
export async function removeMessage(
  actorId: string,
  messageId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const [found] = await tx
      .select({
        gameId: gameMessages.gameId,
        authorId: gameMessages.authorId,
        organizerId: games.organizerId,
      })
      .from(gameMessages)
      .innerJoin(games, eq(games.id, gameMessages.gameId))
      .where(eq(gameMessages.id, messageId));
    if (!found || (actorId !== found.authorId && actorId !== found.organizerId)) {
      throw new ChatError("NOT_FOUND");
    }
    const change = await nextChange(tx, found.gameId);
    await tx
      .update(gameMessages)
      .set({
        change,
        removedAt: now,
        removedBy: actorId === found.authorId ? "author" : "organizer",
      })
      // a second removal changes nothing: the first one stays on record
      .where(and(eq(gameMessages.id, messageId), sql`${gameMessages.removedAt} is null`));
  });
}

// Everything up to `seq` is read. It never goes back, so a slow request can't undo a later one.
export async function markRead(viewerId: string, gameId: string, seq: number): Promise<number> {
  const chat = await chatFor(db, viewerId, gameId);
  const [row] = await db
    .insert(gameChatReads)
    .values({ gameId, profileId: viewerId, lastSeq: Math.min(seq, chat.lastChange) })
    .onConflictDoUpdate({
      target: [gameChatReads.gameId, gameChatReads.profileId],
      set: { lastSeq: sql`greatest(${gameChatReads.lastSeq}, excluded.last_seq)` },
    })
    .returning({ lastSeq: gameChatReads.lastSeq });
  // a message that came just now keeps its notification
  if ((await countUnread(viewerId, gameId)) === 0) {
    await markNotificationRead(db, { kind: "chat_message", of: viewerId, gameId });
  }
  return row.lastSeq;
}
