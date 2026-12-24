// Read models for the chat page and its GET endpoint. The viewer id must come from the
// verified session.
import "server-only";
import { and, asc, count, desc, eq, gt, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { nameOf } from "@/lib/booking/reads";
import { db } from "@/lib/db/client";
import { gameChatReads, gameMessages, games, profiles } from "@/lib/db/schema";
import { notBlockedBy } from "@/lib/safety/blocked";
import type { ReportedMessage } from "@/lib/safety/writes";
import { chatFor } from "./access";
import { ChatError, isChatError } from "./errors";
import { isClosed } from "./rules";
import type { ReadChatQuery } from "./schemas";
import { CHAT_PAGE, type ChatMessage, type ChatPage } from "./types";

const messageColumns = {
  id: gameMessages.id,
  seq: gameMessages.seq,
  change: gameMessages.change,
  authorId: gameMessages.authorId,
  fullName: profiles.fullName,
  displayName: profiles.displayName,
  body: gameMessages.body,
  createdAt: gameMessages.createdAt,
  removedBy: gameMessages.removedBy,
};

// What someone they blocked writes is hidden from a player. The organizer sees everything in
// their own game: nobody else can take a message down. Needs `games` joined.
const seenBy = (viewerId: string) =>
  or(eq(games.organizerId, viewerId), notBlockedBy(viewerId, gameMessages.authorId));

const selectMessages = (where: SQL | undefined, order: SQL) =>
  db
    .select(messageColumns)
    .from(gameMessages)
    .innerJoin(games, eq(games.id, gameMessages.gameId))
    .innerJoin(profiles, eq(profiles.id, gameMessages.authorId))
    .where(where)
    .orderBy(order)
    .limit(CHAT_PAGE + 1);
type MessageRow = Awaited<ReturnType<typeof selectMessages>>[number];

const toMessage = (r: MessageRow): ChatMessage => ({
  id: r.id,
  seq: r.seq,
  author: { id: r.authorId, name: nameOf(r) },
  body: r.removedBy ? null : r.body,
  sentAt: r.createdAt.toISOString(),
  removedBy: r.removedBy,
});

// Without a query: the latest messages. `before` a message: the ones above it. `since` a
// cursor: what was added or removed after it, which is what an open chat keeps asking.
export async function readChat(
  viewerId: string,
  gameId: string,
  { since, before }: ReadChatQuery = {},
  now: Date = new Date(),
): Promise<ChatPage> {
  const chat = await chatFor(db, viewerId, gameId);
  const closed = isClosed(chat, now);
  const here = and(eq(gameMessages.gameId, gameId), seenBy(viewerId));

  if (since !== undefined) {
    // most of the time nothing happened, and then this was the only query
    if (chat.lastChange <= since) return { messages: [], cursor: since, more: false, closed };
    const rows = await selectMessages(
      and(here, gt(gameMessages.change, since)),
      asc(gameMessages.change),
    );
    const page = rows.slice(0, CHAT_PAGE);
    return {
      messages: page.map(toMessage),
      // not lastChange: something may have been added between the two queries. With no rows
      // the changes were all hidden from this person.
      cursor: page.at(-1)?.change ?? chat.lastChange,
      more: rows.length > CHAT_PAGE,
      closed,
    };
  }

  const rows = await selectMessages(
    and(here, before === undefined ? undefined : lt(gameMessages.seq, before)),
    desc(gameMessages.seq),
  );
  return {
    messages: rows.slice(0, CHAT_PAGE).map(toMessage).reverse(),
    // read before the messages, so a change in between is sent again and never lost
    cursor: chat.lastChange,
    more: rows.length > CHAT_PAGE,
    closed,
  };
}

// How many messages of others someone in the chat has not seen.
export async function countUnread(viewerId: string, gameId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(gameMessages)
    .innerJoin(games, eq(games.id, gameMessages.gameId))
    .leftJoin(
      gameChatReads,
      and(eq(gameChatReads.gameId, gameMessages.gameId), eq(gameChatReads.profileId, viewerId)),
    )
    .where(
      and(
        eq(gameMessages.gameId, gameId),
        seenBy(viewerId),
        ne(gameMessages.authorId, viewerId),
        isNull(gameMessages.removedAt),
        gt(gameMessages.seq, sql`coalesce(${gameChatReads.lastSeq}, 0)`),
      ),
    );
  return row.n;
}

// What a report keeps a copy of. A message the reporter could not see, or their own, is not
// found. A removed one still is: taking it down must not hide what it said.
export async function messageForReport(
  viewerId: string,
  messageId: string,
): Promise<ReportedMessage> {
  const [message] = await db
    .select({
      id: gameMessages.id,
      gameId: gameMessages.gameId,
      authorId: gameMessages.authorId,
      text: gameMessages.body,
    })
    .from(gameMessages)
    .where(eq(gameMessages.id, messageId));
  if (!message || message.authorId === viewerId) throw new ChatError("NOT_FOUND");
  await chatFor(db, viewerId, message.gameId).catch((err: unknown) => {
    throw isChatError(err) ? new ChatError("NOT_FOUND") : err;
  });
  return message;
}
