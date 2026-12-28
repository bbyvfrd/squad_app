// src/lib/notifications/notifications.integration.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
vi.mock("server-only", () => ({}));
// What a request would do after its response. Kept, so that a test sends when it wants to.
const later = vi.hoisted(() => ({ run: [] as (() => Promise<void>)[] }));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => later.run.push(fn) }));
const push = vi.hoisted(() => ({
  makeKeys: () => ({ publicKey: "public", privateKey: "private" }),
  send: vi.fn(async (..._: unknown[]) => "sent"),
}));
vi.mock("@/lib/push", () => ({ push }));

import { createUser, gameInput, hoursFromNow } from "@/lib/booking/booking.fixtures";
import { cancelGame, createGame, playersOf } from "@/lib/booking/games";
import { actOnParticipation, requestSpot } from "@/lib/booking/participations";
import { client, db } from "@/lib/db/client";
import { games, notifications, participations, pushKeys, pushSubscriptions } from "@/lib/db/schema";
import { deliverPushes } from "./deliver";
import { markRead, markSeen, notify } from "./notify";
import { countUnread, listNotifications } from "./reads";
import { remind, sendDueReminders } from "./reminders";
import { ensurePublicKey, saveSubscription } from "./subscriptions";

// Pushes need the key pair. One made here is not a real one, so it doesn't stay behind.
beforeAll(async () => {
  await ensurePublicKey("https://squad.test");
});
afterAll(async () => {
  await db.delete(pushKeys).where(eq(pushKeys.publicKey, push.makeKeys().publicKey));
  await client.end();
});
beforeEach(() => {
  later.run = [];
  push.send.mockReset().mockResolvedValue("sent");
});

const HOUR = 3_600_000;
const kinds = async (id: string) => (await listNotifications(id)).map((n) => n.kind);
const unread = async (id: string) => (await countUnread([id])).get(id) ?? 0;

async function setup(over: Parameters<typeof gameInput>[0] = {}) {
  const org = await createUser("Olga Org");
  const player = await createUser("Pasha Player");
  const { id: gameId } = await createGame(org, gameInput({ title: "Friday five", ...over }));
  return { org, player, gameId };
}
async function confirmed(over: Parameters<typeof gameInput>[0] = {}) {
  const s = await setup(over);
  const { id } = await requestSpot(s.player, s.gameId);
  await actOnParticipation(s.org, id, "approve");
  return { ...s, participationId: id };
}

describe("the core loop tells people", () => {
  it("the organizer about a request, and the player about the answer", async () => {
    const { org, player, gameId } = await setup();
    const { id } = await requestSpot(player, gameId);
    const [asked] = await listNotifications(org);
    expect(asked).toMatchObject({
      kind: "spot_requested",
      title: "Pasha Player asked for a spot",
      href: `/app/games/${gameId}/requests`,
      sport: "football",
      unread: true,
    });
    expect(asked.body).toMatch(/^Friday five · /);
    expect(await kinds(player)).toEqual([]);

    await actOnParticipation(org, id, "approve");
    expect(await kinds(player)).toEqual(["spot_approved"]);
    // answered, so it no longer waits for the organizer
    expect(await listNotifications(org)).toMatchObject([{ kind: "spot_requested", unread: false }]);
  });

  it("the player about a decline, and about being removed", async () => {
    const declined = await setup();
    const { id } = await requestSpot(declined.player, declined.gameId);
    await actOnParticipation(declined.org, id, "decline");
    expect(await kinds(declined.player)).toEqual(["spot_declined"]);

    const removed = await confirmed();
    await actOnParticipation(removed.org, removed.participationId, "remove");
    expect(await kinds(removed.player)).toEqual(["spot_removed", "spot_approved"]);
  });

  it("the organizer about a player who leaves, and not about a request taken back", async () => {
    const { org, player, gameId } = await setup();
    const { id } = await requestSpot(player, gameId);
    await actOnParticipation(player, id, "cancel");
    expect(await unread(org)).toBe(0);

    // asks again: the same line, back on top and unread
    await requestSpot(player, gameId);
    expect(await kinds(org)).toEqual(["spot_requested"]);
    expect(await unread(org)).toBe(1);

    await actOnParticipation(org, id, "approve");
    await actOnParticipation(player, id, "cancel");
    expect(await kinds(org)).toEqual(["player_left", "spot_requested"]);
    expect(await unread(org)).toBe(1);
  });

  it("everyone in or waiting about a cancelled game, and not who cancelled it", async () => {
    const { org, player, gameId } = await confirmed();
    const waiting = await createUser("Waiting W");
    const left = await createUser("Left L");
    await requestSpot(waiting, gameId);
    await actOnParticipation(left, (await requestSpot(left, gameId)).id, "cancel");
    await cancelGame(org, gameId);
    expect(await kinds(player)).toEqual(["game_cancelled", "spot_approved"]);
    expect(await kinds(waiting)).toEqual(["game_cancelled"]);
    expect(await kinds(left)).toEqual([]);
    expect(await kinds(org)).not.toContain("game_cancelled");
  });

  it("nobody about a change that was not saved", async () => {
    const { org, player, gameId } = await setup();
    const failed = db.transaction(async (tx) => {
      await notify(tx, { kind: "spot_approved", to: player, gameId, actorId: org });
      throw new Error("rolled back");
    });
    await expect(failed).rejects.toThrow("rolled back");
    expect(await kinds(player)).toEqual([]);
  });
});

describe("notify and markRead", () => {
  it("drops the actor and repeats, and does nothing for nobody", async () => {
    const { org, player, gameId } = await confirmed();
    const all = await db.transaction((tx) => playersOf(tx, gameId, ["approved"]));
    expect(all.sort()).toEqual([org, player].sort());
    await notify(db, { kind: "game_changed", to: [...all, ...all], gameId, actorId: org });
    await notify(db, { kind: "game_changed", to: [org], gameId, actorId: org });
    await notify(db, { kind: "game_changed", to: [], gameId, actorId: org });
    expect((await kinds(player)).filter((k) => k === "game_changed")).toHaveLength(1);
    expect(await kinds(org)).not.toContain("game_changed");
  });

  it("keeps one line for a busy chat, and buzzes once until it is opened", async () => {
    const { org, player, gameId } = await confirmed();
    await deliverPushes();
    await saveSubscription(player, target(player));
    const start = Date.now();
    const at = (seconds: number) => new Date(start + seconds * 1000);
    const write = (seconds: number) =>
      notify(db, {
        kind: "chat_message",
        to: player,
        gameId,
        actorId: org,
        now: at(seconds),
      });
    const read = () => markRead(db, { kind: "chat_message", of: player, gameId });

    // with the chat open, each one is read before the wait is over
    await write(0);
    await deliverPushes(at(5));
    await read();
    await write(8);
    await deliverPushes(at(12));
    await read();
    await deliverPushes(at(30));
    expect(sentTo(player)).toHaveLength(0);

    // with it closed, the first unread one gets through although others keep coming
    for (const s of [40, 44, 48]) await write(s);
    await deliverPushes(at(51));
    expect(sentTo(player)).toHaveLength(1);
    later.run = [];
    await write(60);
    expect(later.run).toHaveLength(0);
    await deliverPushes(at(80));
    expect(sentTo(player)).toHaveLength(1);

    await read();
    expect((await listNotifications(player))[0]).toMatchObject({
      kind: "chat_message",
      title: "New messages in Friday five",
      body: "Latest from Olga Org",
      createdAt: at(60).toISOString(),
      unread: false,
    });
    await write(90);
    await deliverPushes(at(101));
    expect(sentTo(player)).toHaveLength(2);
    expect((await kinds(player)).filter((k) => k === "chat_message")).toHaveLength(1);
  });

  it("marks only the person's own as seen, up to what they saw", async () => {
    const { org, player, gameId } = await confirmed();
    const seenAt = new Date();
    const soon = new Date(seenAt.getTime() + 1000);
    await notify(db, { kind: "game_changed", to: player, gameId, actorId: org, now: soon });
    const [changed] = await listNotifications(player);
    await markSeen(org, { id: changed.id });
    await markSeen(org, { upTo: soon });
    expect(await unread(player)).toBe(2);
    await markSeen(player, { upTo: seenAt });
    expect(await unread(player)).toBe(1);
    await markSeen(player, { id: changed.id });
    expect(await unread(player)).toBe(0);
  });

  it("skips a kind this release doesn't know", async () => {
    const { player, gameId } = await confirmed();
    await db
      .update(notifications)
      .set({ kind: "from_the_future" })
      .where(eq(notifications.gameId, gameId));
    expect(await listNotifications(player)).toEqual([]);
    expect(await unread(player)).toBe(0);
  });
});

describe("reminders", () => {
  // The game starts in `hours`; everyone got their spot long before.
  async function gameIn(hours: number) {
    const s = await confirmed({ startsAt: hoursFromNow(hours) });
    await db
      .update(participations)
      .set({ decidedAt: new Date(Date.now() - 48 * HOUR) })
      .where(eq(participations.gameId, s.gameId));
    return s;
  }
  const reminders = async (id: string) =>
    (await kinds(id)).filter((k) => k.startsWith("reminder_"));

  it("reach the organizer and the player a day before and two hours before, once each", async () => {
    const { org, player } = await gameIn(23);
    await sendDueReminders();
    await sendDueReminders();
    await Promise.all([sendDueReminders(), sendDueReminders()]);
    expect(await reminders(org)).toEqual(["reminder_day"]);
    expect(await reminders(player)).toEqual(["reminder_day"]);

    const later = new Date(Date.now() + 21.5 * HOUR);
    await sendDueReminders(later);
    await sendDueReminders(later);
    expect(await reminders(player)).toEqual(["reminder_soon", "reminder_day"]);
  });

  it("wait until they are due, and stop once the game has started", async () => {
    const far = await gameIn(25);
    await remind(far.player);
    expect(await reminders(far.player)).toEqual([]);
    await remind(far.player, new Date(Date.now() + 26 * HOUR));
    expect(await reminders(far.player)).toEqual([]);
  });

  it("send only the later one when the job was away in between", async () => {
    const { player } = await gameIn(1);
    await remind(player);
    expect(await reminders(player)).toEqual(["reminder_soon"]);
  });

  it("leave out a cancelled game, a pending request and whoever just got a spot", async () => {
    const cancelled = await gameIn(23);
    await cancelGame(cancelled.org, cancelled.gameId);
    await remind(cancelled.player);
    expect(await reminders(cancelled.player)).toEqual([]);

    const s = await gameIn(23);
    const waiting = await createUser("Waiting R");
    const { id } = await requestSpot(waiting, s.gameId);
    await remind(waiting);
    expect(await reminders(waiting)).toEqual([]);
    await actOnParticipation(s.org, id, "approve");
    await remind(waiting);
    expect(await reminders(waiting)).toEqual([]);
    await remind(waiting, new Date(Date.now() + 21.5 * HOUR));
    expect(await reminders(waiting)).toEqual(["reminder_soon"]);
  });

  it("come again when the game moves", async () => {
    const { player, gameId } = await gameIn(23);
    await remind(player);
    await db
      .update(games)
      .set({ startsAt: new Date(Date.now() + 47 * HOUR) })
      .where(eq(games.id, gameId));
    await remind(player);
    expect(await reminders(player)).toHaveLength(1);
    await remind(player, new Date(Date.now() + 24 * HOUR));
    expect(await reminders(player)).toEqual(["reminder_day", "reminder_day"]);
  });
});

const target = (id: string) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
  p256dh: "p",
  auth: "a",
});
// Other test files' rows wait in the same table, so only this person's sends count.
const sentTo = (id: string) =>
  push.send.mock.calls.filter((c) => (c[0] as { endpoint: string }).endpoint.endsWith(id));

describe("phones", () => {
  it("get what the list says, after the response, once", async () => {
    const { org, player, gameId } = await setup();
    await saveSubscription(org, target(org));
    await requestSpot(player, gameId);
    expect(sentTo(org)).toHaveLength(0);
    expect(later.run.length).toBeGreaterThan(0);
    await Promise.all(later.run.map((run) => run()));
    await deliverPushes();
    expect(sentTo(org)).toHaveLength(1);
    const [item] = await listNotifications(org);
    expect(sentTo(org)[0][1]).toEqual({
      id: item.id,
      title: item.title,
      body: item.body,
      url: item.href,
      unread: 1,
    });
  });

  it("can still hear of a message once the game has started, until the chat closes", async () => {
    const { org, player, gameId } = await confirmed();
    await saveSubscription(player, target(player));
    const now = new Date();
    const startsAt = new Date(now.getTime() - 2 * HOUR);
    await db.update(games).set({ startsAt, endsAt: null }).where(eq(games.id, gameId));
    // what came before the message is no news here
    await markSeen(player, { upTo: now });
    const sent = new Date(now.getTime() - HOUR / 60);
    await notify(db, { kind: "chat_message", to: player, gameId, actorId: org, now: sent });
    await deliverPushes(now);
    const ttl = sentTo(player).map((call) => call[3]);
    expect(ttl).toEqual([22 * 3600]);
  });

  it("hear nothing that was read in the meantime or is an hour old", async () => {
    const { org, player, gameId } = await setup();
    await saveSubscription(player, target(player));
    const about = { kind: "game_changed", gameId, actorId: org } as const;
    await notify(db, { ...about, to: player });
    await markRead(db, { ...about, of: player });
    await deliverPushes();
    await notify(db, { ...about, to: player, now: new Date(Date.now() - 2 * HOUR) });
    await deliverPushes();
    expect(sentTo(player)).toHaveLength(0);
  });

  it("are forgotten once their browser says stop, and kept after a passing failure", async () => {
    const { org, player, gameId } = await setup();
    const has = async () =>
      (
        await db
          .select()
          .from(pushSubscriptions)
          .where(inArray(pushSubscriptions.profileId, [player]))
      ).length;
    await saveSubscription(player, target(player));
    const tell = async () => {
      await notify(db, { kind: "game_changed", to: player, gameId, actorId: org });
      await deliverPushes();
    };
    push.send.mockResolvedValue("failed");
    await tell();
    expect(await has()).toBe(1);
    push.send.mockResolvedValue("gone");
    await tell();
    expect(await has()).toBe(0);
  });

  it("move to whoever signs in on them, and are ten at most", async () => {
    const [a, b] = [await createUser("First F"), await createUser("Second S")];
    await saveSubscription(a, target("shared"));
    await saveSubscription(b, target("shared"));
    const of = (id: string) =>
      db.select().from(pushSubscriptions).where(eq(pushSubscriptions.profileId, id));
    expect(await of(a)).toHaveLength(0);
    expect(await of(b)).toHaveLength(1);
    for (let i = 0; i < 11; i++) {
      await saveSubscription(b, target(`${b}-${i}`), new Date(Date.now() + 1000 * (i + 1)));
    }
    const kept = (await of(b)).map((t) => t.endpoint);
    expect(kept).toHaveLength(10);
    expect(kept).not.toContain(target("shared").endpoint);
  });

  it("are all signed with one key pair", async () => {
    const [one, two] = await Promise.all([
      ensurePublicKey("https://squad.test"),
      ensurePublicKey("https://squad.test"),
    ]);
    expect(one).toBe(two);
  });
});
