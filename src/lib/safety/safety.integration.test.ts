import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("server-only", () => ({}));

import { keyOf, takeAttempt } from "@/lib/auth/limits";
import { createUser, gameInput } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { actOnParticipation, requestSpot } from "@/lib/booking/participations";
import {
  countOpenGames,
  getGameDetail,
  listMyGames,
  listOpenGames,
  listOpenGamesOnMap,
} from "@/lib/booking/reads";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { attemptLimits, reports } from "@/lib/db/schema";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { listNotifications } from "@/lib/notifications/reads";
import { blockPlayer, listBlocked, reportPlayer, unblockPlayer } from "./writes";

afterAll(async () => {
  await client.end();
});

const NOT_FOUND = { code: "NOT_FOUND", status: 404 };

async function twoPlayers() {
  const host = await createUser("Host Player");
  const other = await createUser("Other Player");
  await ensureClientProfile(host);
  await ensureClientProfile(other);
  const title = `Safety ${newId()}`; // found by its text, whatever else is in the database
  const game = (await createGame(host, gameInput({ title, point: { lat: 40.3777, lng: 49.892 } })))
    .id;
  const seenBy = async (viewer: string) => ({
    listed: (await listOpenGames(viewer, { q: title })).items.length,
    counted: (await countOpenGames(viewer, { q: title })).total,
    onMap: (await listOpenGamesOnMap(viewer, { q: title })).length,
  });
  return { host, other, game, seenBy };
}

describe("blocking", () => {
  it.each(["the host", "the player"])("hides the game when %s blocks", async (who) => {
    const { host, other, game, seenBy } = await twoPlayers();
    expect(await seenBy(other)).toEqual({ listed: 1, counted: 1, onMap: 1 });

    const [blocker, blocked] = who === "the host" ? [host, other] : [other, host];
    await blockPlayer(blocker, blocked);
    await blockPlayer(blocker, blocked); // again is fine
    expect(await seenBy(other)).toEqual({ listed: 0, counted: 0, onMap: 0 });
    expect(await seenBy(host)).toEqual({ listed: 1, counted: 1, onMap: 1 });
    await expect(getGameDetail(other, game)).rejects.toMatchObject(NOT_FOUND);
    await expect(requestSpot(other, game)).rejects.toMatchObject(NOT_FOUND);

    expect((await listBlocked(blocker)).map((p) => p.name)).toEqual([
      who === "the host" ? "Other Player" : "Host Player",
    ]);
    expect(await listBlocked(blocked)).toEqual([]); // not told

    await unblockPlayer(blocked, blocker); // not theirs to undo
    expect((await seenBy(other)).listed).toBe(0);
    await unblockPlayer(blocker, blocked);
    expect((await seenBy(other)).listed).toBe(1);
    await requestSpot(other, game);
  });

  it("takes the player out of the host's games, which are then hidden from them", async () => {
    const { host, other, game } = await twoPlayers();
    const { id } = await requestSpot(other, game);
    await actOnParticipation(host, id, "approve");
    const second = (await createGame(host, gameInput())).id;
    await requestSpot(other, second);

    const playing = async () =>
      (await listMyGames(other, { role: "playing", when: "upcoming" })).map((g) => g.id).sort();
    expect(await playing()).toEqual([game, second].sort());

    await blockPlayer(host, other);
    await expect(getGameDetail(other, game)).rejects.toMatchObject(NOT_FOUND);
    await expect(getGameDetail(other, second)).rejects.toMatchObject(NOT_FOUND);
    expect(await playing()).toEqual([]);
    // they do hear that they are out, or they would come to play
    const told = (await listNotifications(other)).map((n) => n.kind);
    expect(told).toEqual(expect.arrayContaining(["spot_removed", "spot_declined"]));

    await unblockPlayer(host, other);
    expect((await getGameDetail(other, game)).viewer).toMatchObject({
      status: "cancelled",
      cancelledBy: "organizer",
    });
    expect((await getGameDetail(other, second)).viewer.status).toBe("declined");
    expect(await playing()).toEqual([game, second].sort());
  });

  it("hides a game the blocker asked for once they take the request back", async () => {
    const { host, other, game } = await twoPlayers();
    const { id } = await requestSpot(other, game);
    await blockPlayer(other, host);
    expect((await getGameDetail(other, game)).viewer.status).toBe("requested");
    await actOnParticipation(other, id, "cancel");
    await expect(getGameDetail(other, game)).rejects.toMatchObject(NOT_FOUND);
  });

  it("leaves the blocker the spot they have in the other's game", async () => {
    const { host, other, game } = await twoPlayers();
    const { id } = await requestSpot(other, game);
    await actOnParticipation(host, id, "approve");
    await blockPlayer(other, host);
    expect((await getGameDetail(other, game)).viewer.status).toBe("approved");
    const mine = await listMyGames(other, { role: "playing", when: "upcoming" });
    expect(mine.map((g) => g.id)).toContain(game);
  });

  it("is only for another player who is there", async () => {
    const { host } = await twoPlayers();
    await expect(blockPlayer(host, host)).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(blockPlayer(host, newId())).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("reporting", () => {
  const spam = { reason: "spam", details: null } as const;

  it("keeps who, whom, where and why", async () => {
    const { host, other, game } = await twoPlayers();
    const { id } = await reportPlayer(other, { playerId: host, gameId: game, ...spam });
    const [saved] = await db.select().from(reports).where(eq(reports.id, id));
    expect(saved).toMatchObject({
      reporterId: other,
      reportedId: host,
      gameId: game,
      messageId: null,
      ...spam,
    });
  });

  it("keeps the text of a message, and only of the person reported", async () => {
    const { host, other, game } = await twoPlayers();
    const message = { id: newId(), gameId: game, authorId: host, text: "Something rude" };
    const { id } = await reportPlayer(other, { playerId: host, ...spam }, message);
    const [saved] = await db.select().from(reports).where(eq(reports.id, id));
    expect(saved).toMatchObject({ messageId: message.id, messageText: message.text, gameId: game });
    await expect(
      reportPlayer(other, { playerId: host, ...spam }, { ...message, authorId: other }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("refuses a game the person has nothing to do with, and oneself", async () => {
    const { host, other, game } = await twoPlayers();
    const refused = { code: "INVALID_INPUT" };
    await expect(
      reportPlayer(host, { playerId: other, gameId: game, ...spam }),
    ).rejects.toMatchObject(refused);
    await expect(reportPlayer(host, { playerId: host, ...spam })).rejects.toMatchObject(refused);
  });
});

// The way the founder reads them.
it("list-reports prints a report, with what people typed in quotes", async () => {
  const { host, other, game } = await twoPlayers();
  const details = `Swore at me ${newId()}\nsecond line`;
  await reportPlayer(other, { playerId: host, gameId: game, reason: "harassment", details });
  const { stdout } = await promisify(execFile)("node", ["scripts/list-reports.mjs"]);
  const report = stdout.split("\n\n").find((block) => block.includes(JSON.stringify(details)));
  expect(report).toContain("harassment");
  expect(report).toContain(`About:   "Host Player" (${host}), reported 1 time(s)`);
  expect(report).toContain(`By:      "Other Player" (${other})`);
}, 30_000);

describe("takeAttempt", () => {
  it("counts tries sent at the same time, per person, and starts again later", async () => {
    const who = newId();
    const tries = await Promise.allSettled(
      Array.from({ length: 8 }, () => takeAttempt("resetCode", who)),
    );
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(5);
    await expect(takeAttempt("resetCode", who)).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await expect(takeAttempt("resetCode", newId())).resolves.toBeUndefined();
    await expect(takeAttempt("resetEmail", who)).resolves.toBeUndefined();
    // Its hour is over. Not by passing a later time: that ends the hour of every other test's.
    await db
      .update(attemptLimits)
      .set({ resetsAt: new Date(Date.now() - 1000) })
      .where(eq(attemptLimits.key, keyOf("resetCode", who)));
    await expect(takeAttempt("resetCode", who)).resolves.toBeUndefined();
  });
});
