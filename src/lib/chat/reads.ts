// Read models for the chat page and its GET endpoint. The viewer id must come from the
// verified session.
import "server-only";
import { and, asc, count, desc, eq, gt, isNull, lt, ne, sql, type SQL } from "drizzle-orm";
import { nameOf } from "@/lib/booking/reads";
import { db } from "@/lib/db/client";
import { gameChatReads, gameMessages, profiles } from "@/lib/db/schema";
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

const selectMessages = (where: SQL | undefined, order: SQL) =>
  db
    .select(messageColumns)
    .from(gameMessages)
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
  const here = eq(gameMessages.gameId, gameId);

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
      // not lastChange: something may have been added between the two queries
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
    .leftJoin(
      gameChatReads,
      and(eq(gameChatReads.gameId, gameMessages.gameId), eq(gameChatReads.profileId, viewerId)),
    )
    .where(
      and(
        eq(gameMessages.gameId, gameId),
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
): Promise<{ gameId: string; authorId: string; body: string }> {
  const [message] = await db
    .select({
      gameId: gameMessages.gameId,
      authorId: gameMessages.authorId,
      body: gameMessages.body,
    })
    .from(gameMessages)
    .where(eq(gameMessages.id, messageId));
  if (!message || message.authorId === viewerId) throw new ChatError("NOT_FOUND");
  await chatFor(db, viewerId, message.gameId).catch((err: unknown) => {
    throw isChatError(err) ? new ChatError("NOT_FOUND") : err;
  });
  return message;
}
