import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { createUser, gameInput, hoursFromNow } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { actOnParticipation, requestSpot } from "@/lib/booking/participations";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { gameMessages, games, notifications } from "@/lib/db/schema";
import { blockPlayer, unblockPlayer } from "@/lib/safety/writes";
import { countUnread, messageForReport, readChat } from "./reads";
import { CHAT_PAGE } from "./types";
import { BURST, markRead, removeMessage, sendMessage } from "./writes";

afterAll(async () => {
  await client.end();
});

let organizer: string;
let player: string;
let outsider: string;
let gameId: string;
let spot: string;

beforeEach(async () => {
  [organizer, player, outsider] = await Promise.all(
    ["Orxan", "Leyla", "Nigar"].map((name) => createUser(name)),
  );
  gameId = (await createGame(organizer, gameInput())).id;
  spot = (await requestSpot(player, gameId)).id;
  await actOnParticipation(organizer, spot, "approve");
});

const say = async (who: string, body: string, now?: Date) =>
  (await sendMessage(who, gameId, body, undefined, now)).message;
const bodies = async (who: string) => (await readChat(who, gameId)).messages.map((m) => m.body);
// Rows straight into the table: a long chat, without the limit on speed.
async function fill(n: number) {
  await db.insert(gameMessages).values(
    Array.from({ length: n }, (_, i) => ({
      id: newId(),
      gameId,
      authorId: organizer,
      body: `m${i + 1}`,
      seq: i + 1,
      change: i + 1,
    })),
  );
  await client`insert into game_chats (game_id, last_change) values (${gameId}, ${n})`;
}

describe("who is in the chat", () => {
  it("is the organizer and the players with a confirmed spot", async () => {
    await say(organizer, "Bring a white shirt");
    await say(player, "Will do");
    const { messages, more, closed } = await readChat(player, gameId);
    expect(messages).toMatchObject([
      { author: { id: organizer, name: "Orxan" }, body: "Bring a white shirt", removedBy: null },
      { author: { id: player, name: "Leyla" }, body: "Will do", removedBy: null },
    ]);
    expect({ more, closed }).toEqual({ more: false, closed: false });
  });

  const refused = async (who: string) => {
    const no = { code: "NOT_IN_GAME" };
    await expect(readChat(who, gameId)).rejects.toMatchObject(no);
    await expect(readChat(who, gameId, { since: 0 })).rejects.toMatchObject(no);
    await expect(sendMessage(who, gameId, "Hi")).rejects.toMatchObject(no);
    await expect(markRead(who, gameId, 1)).rejects.toMatchObject(no);
  };
  it("is not a stranger, or someone whose request waits or was declined", async () => {
    await say(organizer, "Private");
    await refused(outsider);
    const asked = await requestSpot(outsider, gameId);
    await refused(outsider);
    await actOnParticipation(organizer, asked.id, "decline");
    await refused(outsider);
  });
  it("is no longer a player who was removed", async () => {
    await say(player, "Hi");
    await actOnParticipation(organizer, spot, "remove");
    await refused(player);
    expect(await bodies(organizer)).toEqual(["Hi"]);
  });
  it("is no longer a player who left, until they are approved again", async () => {
    await say(organizer, "Hi");
    await actOnParticipation(player, spot, "cancel");
    await refused(player);
    await requestSpot(player, gameId);
    await actOnParticipation(organizer, spot, "approve");
    expect(await bodies(player)).toEqual(["Hi"]);
  });
  it("is nobody once the game is deleted, and there is none without a game", async () => {
    await db.update(games).set({ deletedAt: new Date() }).where(eq(games.id, gameId));
    await expect(readChat(organizer, gameId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readChat(organizer, newId())).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("sending", () => {
  it("sends once for one key, however often it is tried", async () => {
    const key = newId();
    const tries = await Promise.all(
      [1, 2, 3].map(() => sendMessage(player, gameId, "Late by 10", key.toUpperCase())),
    );
    expect(tries.map((t) => t.message.id)).toEqual([key, key, key]);
    expect(tries.filter((t) => !t.existing)).toHaveLength(1);
    expect(await bodies(organizer)).toEqual(["Late by 10"]);
  });
  it("refuses a key that belongs to someone else or to another chat", async () => {
    const key = newId();
    await sendMessage(player, gameId, "Mine", key);
    const bad = { code: "INVALID_INPUT" };
    await expect(sendMessage(organizer, gameId, "x", key)).rejects.toMatchObject(bad);
    const other = (await createGame(player, gameInput())).id;
    await expect(sendMessage(player, other, "x", key)).rejects.toMatchObject(bad);
  });
  it("stops someone who floods the chat, and only them", async () => {
    const start = new Date();
    for (let i = 0; i < BURST.messages; i += 1) await say(player, `${i}`, start);
    await expect(say(player, "more", start)).rejects.toMatchObject({ code: "TOO_FAST" });
    await say(organizer, "Slow down", start);
    const later = new Date(start.getTime() + (BURST.seconds + 1) * 1000);
    await expect(say(player, "Sorry", later)).resolves.toMatchObject({ body: "Sorry" });
  });
  it("stays open for a day after the game, cancelled or not, and can then only be read", async () => {
    const input = gameInput({ startsAt: hoursFromNow(1), endsAt: hoursFromNow(3) });
    gameId = (await createGame(organizer, input)).id;
    await db.update(games).set({ status: "cancelled" }).where(eq(games.id, gameId));
    await say(organizer, "Sorry, it rains", new Date(hoursFromNow(26)));
    const after = new Date(hoursFromNow(27.1));
    await expect(say(organizer, "Hi", after)).rejects.toMatchObject({ code: "CHAT_CLOSED" });
    const chat = await readChat(organizer, gameId, {}, after);
    expect(chat.closed).toBe(true);
    expect(chat.messages).toHaveLength(1);
  });
});

describe("what changed since", () => {
  it("is nothing, then the new messages, then a removal", async () => {
    const first = await say(organizer, "One");
    const { cursor } = await readChat(player, gameId);
    expect(await readChat(player, gameId, { since: cursor })).toMatchObject({
      messages: [],
      cursor,
      more: false,
    });
    await say(organizer, "Two");
    await say(organizer, "Three");
    const next = await readChat(player, gameId, { since: cursor });
    expect(next.messages.map((m) => m.body)).toEqual(["Two", "Three"]);
    await removeMessage(organizer, first.id);
    const last = await readChat(player, gameId, { since: next.cursor });
    expect(last.messages).toMatchObject([
      { id: first.id, seq: first.seq, body: null, removedBy: "author" },
    ]);
  });
  it("misses nothing while many write at once", async () => {
    const sent = Array.from({ length: 8 }, (_, i) => [
      say(organizer, `o${i}`),
      say(player, `p${i}`),
    ]);
    let done = false;
    const writing = Promise.all(sent.flat()).then(() => (done = true));
    const seen: (string | null)[] = [];
    let cursor = 0;
    for (;;) {
      const last = done; // one more look after the last write
      const page = await readChat(player, gameId, { since: cursor });
      seen.push(...page.messages.map((m) => m.body));
      cursor = page.cursor;
      if (last) break;
    }
    await writing;
    expect(seen).toHaveLength(16);
    expect(seen).toEqual(await bodies(player));
  });
  it("comes in pages", async () => {
    await fill(CHAT_PAGE + 5);
    const first = await readChat(player, gameId, { since: 0 });
    expect(first.messages).toHaveLength(CHAT_PAGE);
    expect(first.more).toBe(true);
    const rest = await readChat(player, gameId, { since: first.cursor });
    expect(rest.messages.map((m) => m.body).at(-1)).toBe(`m${CHAT_PAGE + 5}`);
    expect(rest.messages).toHaveLength(5);
    expect(rest.more).toBe(false);
  });
});

it("opens on the latest messages, with the older ones in pages above", async () => {
  await fill(CHAT_PAGE + 5);
  const latest = await readChat(player, gameId);
  expect(latest.messages[0].body).toBe("m6");
  expect(latest.messages.at(-1)!.body).toBe(`m${CHAT_PAGE + 5}`);
  expect(latest.more).toBe(true);
  const older = await readChat(player, gameId, { before: latest.messages[0].seq });
  expect(older.messages.map((m) => m.body)).toEqual(["m1", "m2", "m3", "m4", "m5"]);
  expect(older.more).toBe(false);
});

describe("removing", () => {
  it("lets the author and the organizer, and nobody else", async () => {
    const own = await say(player, "Typo");
    const rude = await say(player, "Rude");
    const theirs = await say(organizer, "Keep");
    const no = { code: "NOT_FOUND" };
    await expect(removeMessage(player, theirs.id)).rejects.toMatchObject(no);
    await expect(removeMessage(outsider, own.id)).rejects.toMatchObject(no);
    await expect(removeMessage(player, newId())).rejects.toMatchObject(no);
    await removeMessage(player, own.id);
    await removeMessage(organizer, rude.id);
    await removeMessage(player, rude.id); // the first removal stays
    expect((await readChat(player, gameId)).messages).toMatchObject([
      { body: null, removedBy: "author" },
      { body: null, removedBy: "organizer" },
      { body: "Keep", removedBy: null },
    ]);
  });
  it("still works for an author who left the game", async () => {
    const own = await say(player, "My number is 050");
    await actOnParticipation(player, spot, "cancel");
    await removeMessage(player, own.id);
    expect(await bodies(organizer)).toEqual([null]);
  });
});

it("counts what others wrote and nobody removed as unread, until it is read", async () => {
  await say(player, "Mine");
  const one = await say(organizer, "One");
  const two = await say(organizer, "Two");
  const gone = await say(organizer, "Gone");
  await removeMessage(organizer, gone.id);
  expect(await countUnread(player, gameId)).toBe(2);
  expect(await countUnread(organizer, gameId)).toBe(1);
  await markRead(player, gameId, one.seq);
  expect(await countUnread(player, gameId)).toBe(1);
  await markRead(player, gameId, two.seq);
  await markRead(player, gameId, one.seq); // a slow request, answered late
  expect(await countUnread(player, gameId)).toBe(0);
  // a number from the future can't hide what is still to come
  await markRead(player, gameId, 1_000_000);
  await say(organizer, "New");
  expect(await countUnread(player, gameId)).toBe(1);
});

it("tells the others once, until they have read the chat", async () => {
  const lines = async () =>
    db
      .select({ to: notifications.profileId, read: notifications.readAt })
      .from(notifications)
      .where(and(eq(notifications.gameId, gameId), eq(notifications.kind, "chat_message")));
  const one = await say(organizer, "One");
  const two = await say(organizer, "Two");
  expect(await lines()).toEqual([{ to: player, read: null }]);
  await markRead(player, gameId, one.seq);
  expect(await lines()).toEqual([{ to: player, read: null }]);
  await markRead(player, gameId, two.seq);
  expect(await lines()).toEqual([{ to: player, read: expect.any(Date) }]);
  await say(organizer, "Three");
  expect(await lines()).toEqual([{ to: player, read: null }]);
});

describe("someone the reader blocked", () => {
  let other: string;
  beforeEach(async () => {
    other = await createUser("Tural");
    const asked = await requestSpot(other, gameId);
    await actOnParticipation(organizer, asked.id, "approve");
    await blockPlayer(player, other);
  });
  const told = async () =>
    (
      await db
        .select({ to: notifications.profileId })
        .from(notifications)
        .where(and(eq(notifications.gameId, gameId), eq(notifications.kind, "chat_message")))
    ).map((n) => n.to);

  it("is hidden from them, and nobody else notices", async () => {
    const { cursor } = await readChat(player, gameId);
    await say(other, "Rude");
    expect(await bodies(player)).toEqual([]);
    expect(await countUnread(player, gameId)).toBe(0);
    expect(await told()).toEqual([organizer]);
    // the hidden change is not asked for again and again
    const next = await readChat(player, gameId, { since: cursor });
    expect(next).toMatchObject({ messages: [], cursor: cursor + 1 });
    await say(organizer, "Stop it");
    expect(await bodies(player)).toEqual(["Stop it"]);
    expect(await bodies(organizer)).toEqual(["Rude", "Stop it"]);
    await say(player, "Thanks");
    expect(await bodies(other)).toEqual(["Rude", "Stop it", "Thanks"]);
    await unblockPlayer(player, other);
    expect(await bodies(player)).toEqual(["Rude", "Stop it", "Thanks"]);
  });

  it("is still there for the organizer, who alone can take it down", async () => {
    const { id } = await say(player, "Rude");
    await blockPlayer(organizer, player); // which also takes the spot
    expect(await bodies(organizer)).toEqual(["Rude"]);
    expect(await countUnread(organizer, gameId)).toBe(1);
    await removeMessage(organizer, id);
    expect(await bodies(other)).toEqual([null]);
  });

  it("hides the organizer from a player too, and they still have the spot", async () => {
    await blockPlayer(player, organizer);
    await say(organizer, "Bring water");
    expect(await bodies(player)).toEqual([]);
    expect(await told()).toEqual([other]);
  });
});

describe("a message for a report", () => {
  it("has the words, removed or not, for someone in the chat who did not write it", async () => {
    const { id } = await say(player, "Rude");
    await removeMessage(player, id);
    await expect(messageForReport(organizer, id)).resolves.toEqual({
      id,
      gameId,
      authorId: player,
      text: "Rude",
    });
    const no = { code: "NOT_FOUND" };
    await expect(messageForReport(player, id)).rejects.toMatchObject(no);
    await expect(messageForReport(outsider, id)).rejects.toMatchObject(no);
    await expect(messageForReport(organizer, newId())).rejects.toMatchObject(no);
  });
});

it("goes with its game and its author", async () => {
  await say(player, "Hi");
  await client`delete from auth.users where id = ${player}`;
  expect(await bodies(organizer)).toEqual([]);
  // the numbers go on, so an open chat still sees what comes next
  const next = await say(organizer, "Anyone?");
  expect(next.seq).toBe(2);
  await db.delete(games).where(eq(games.id, gameId));
  const left = await db
    .select({ id: gameMessages.id })
    .from(gameMessages)
    .where(eq(gameMessages.gameId, gameId));
  expect(left).toEqual([]);
});

it("is closed to Supabase's Data API", async () => {
  const rows = await client<{ held: string }[]>`
    select r.role || ' ' || p.privilege || ' ' || t.name as held
    from (values ('game_chats'), ('game_messages'), ('game_chat_reads')) as t(name)
    cross join (values ('anon'), ('authenticated')) as r(role)
    cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) as p(privilege)
    where has_table_privilege(r.role, 'public.' || t.name, p.privilege)`;
  expect(rows).toEqual([]);
});
