// src/lib/booking/participations.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { games, notifications, participations } from "@/lib/db/schema";
import { createUser, gameInput } from "./booking.fixtures";
import { BookingError } from "./errors";
import { cancelGame, createGame } from "./games";
import { actOnParticipation, listRequestsForOrganizer, requestSpot } from "./participations";
import { getGameDetail } from "./reads";
import { setSportSkill } from "./skills";

afterAll(async () => {
  await client.end();
});

async function codeOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof BookingError ? e.code : String(e);
  }
}

async function setup(capacity = 4) {
  const org = await createUser("Org P");
  const { id } = await createGame(org, gameInput({ capacity }));
  return { org, gameId: id };
}

describe("the core loop", () => {
  it("request then approve confirms the spot", async () => {
    const { org, gameId } = await setup();
    const player = await createUser("Player P1");
    const req = await requestSpot(player, gameId);
    expect(req.status).toBe("requested");
    expect((await getGameDetail(org, gameId)).pendingCount).toBe(1);

    const done = await actOnParticipation(org, req.id, "approve");
    expect(done).toEqual({ id: req.id, status: "approved", cancelledBy: null });
    const detail = await getGameDetail(player, gameId);
    expect(detail.confirmedCount).toBe(2);
    expect(detail.viewer.status).toBe("approved");
  });

  it("a second request is ALREADY_REQUESTED, and a parallel double tap makes one row", async () => {
    const { gameId } = await setup();
    const player = await createUser("Player P2");
    const results = await Promise.allSettled([
      requestSpot(player, gameId),
      requestSpot(player, gameId),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect((rejected.reason as BookingError).code).toBe("ALREADY_REQUESTED");
    const rows = await db.select().from(participations).where(eq(participations.playerId, player));
    expect(rows).toHaveLength(1);
    expect(await codeOf(requestSpot(player, gameId))).toBe("ALREADY_REQUESTED");
  });

  it("stops a player who keeps asking and taking it back, in this game alone", async () => {
    const { org, gameId } = await setup();
    const other = await createGame(org, gameInput());
    const player = await createUser("Player Again");
    for (let i = 0; i < 5; i++) {
      const { id } = await requestSpot(player, gameId);
      await actOnParticipation(player, id, "cancel");
    }
    await expect(requestSpot(player, gameId)).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
    expect((await requestSpot(player, other.id)).status).toBe("requested");
    expect((await requestSpot(await createUser("Someone"), gameId)).status).toBe("requested");
  });

  it("decline is final, own cancel reopens, removal is final", async () => {
    const { org, gameId } = await setup();
    const declined = await createUser("Declined P");
    const r1 = await requestSpot(declined, gameId);
    await actOnParticipation(org, r1.id, "decline");
    expect(await codeOf(requestSpot(declined, gameId))).toBe("REQUEST_CLOSED");

    const changesMind = await createUser("Changes Mind P");
    const r2 = await requestSpot(changesMind, gameId);
    expect(await actOnParticipation(changesMind, r2.id, "cancel")).toMatchObject({
      status: "cancelled",
      cancelledBy: "player",
    });
    const again = await requestSpot(changesMind, gameId);
    expect(again).toEqual({ id: r2.id, status: "requested", waitlistPosition: null }); // same row reopened

    const removed = await createUser("Removed P");
    const r3 = await requestSpot(removed, gameId);
    await actOnParticipation(org, r3.id, "approve");
    expect(await actOnParticipation(org, r3.id, "remove")).toMatchObject({
      status: "cancelled",
      cancelledBy: "organizer",
    });
    expect(await codeOf(requestSpot(removed, gameId))).toBe("REQUEST_CLOSED");
  });

  it("serializes two approvals for the last spot", async () => {
    const { org, gameId } = await setup(2); // organizer + one spot
    const a = await requestSpot(await createUser("Racer A"), gameId);
    const b = await requestSpot(await createUser("Racer B"), gameId);
    const results = await Promise.allSettled([
      actOnParticipation(org, a.id, "approve"),
      actOnParticipation(org, b.id, "approve"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect((rejected.reason as BookingError).code).toBe("GAME_FULL");
    expect((await getGameDetail(org, gameId)).confirmedCount).toBe(2);
  });

  it("blocks requests on cancelled and started games, and the organizer's own", async () => {
    const own = await setup();
    expect(await codeOf(requestSpot(own.org, own.gameId))).toBe("OWN_GAME");

    const cancelled = await setup();
    await cancelGame(cancelled.org, cancelled.gameId);
    expect(await codeOf(requestSpot(await createUser("Too Late C"), cancelled.gameId))).toBe(
      "GAME_CANCELLED",
    );

    const started = await setup();
    const afterStart = new Date(Date.now() + 49 * 3_600_000); // fixtures start games at +48h
    expect(
      await codeOf(requestSpot(await createUser("Too Late S"), started.gameId, afterStart)),
    ).toBe("GAME_STARTED");
  });

  it("never lets the organizer leave or remove their own spot", async () => {
    const { org, gameId } = await setup();
    const rows = await listRequestsForOrganizer(org, gameId);
    const own = rows.find((r) => r.isOrganizer)!;
    expect(await codeOf(actOnParticipation(org, own.id, "remove"))).toBe("OWN_GAME");
    expect(await codeOf(actOnParticipation(org, own.id, "cancel"))).toBe("OWN_GAME");
  });
});

describe("the waitlist of a full game", () => {
  async function fullGame() {
    const { org, gameId } = await setup(2);
    const filler = await createUser("Filler");
    const spot = await requestSpot(filler, gameId);
    await actOnParticipation(org, spot.id, "approve");
    return { org, gameId, filler, spotId: spot.id };
  }
  const waitlistFor = async (viewer: string, gameId: string) =>
    (await getGameDetail(viewer, gameId)).waitlist;

  it("keeps the order in which players asked, and leaving costs the place", async () => {
    const { org, gameId } = await fullGame();
    const [first, second] = await Promise.all(["First", "Second"].map(createUser));
    const a = await requestSpot(first, gameId);
    expect(a.waitlistPosition).toBe(1);
    expect((await requestSpot(second, gameId)).waitlistPosition).toBe(2);
    expect(await waitlistFor(second, gameId)).toEqual({ count: 2, position: 2 });
    expect(await waitlistFor(org, gameId)).toEqual({ count: 2, position: null });

    await actOnParticipation(first, a.id, "cancel");
    expect(await waitlistFor(second, gameId)).toEqual({ count: 1, position: 1 });
    expect((await requestSpot(first, gameId)).waitlistPosition).toBe(2);
  });

  it("gives a freed spot to whoever the organizer approves", async () => {
    const { org, gameId, filler, spotId } = await fullGame();
    const [first, second] = await Promise.all(["First", "Second"].map(createUser));
    await requestSpot(first, gameId);
    const b = await requestSpot(second, gameId);
    expect(await codeOf(actOnParticipation(org, b.id, "approve"))).toBe("GAME_FULL");

    await actOnParticipation(filler, spotId, "cancel");
    // nobody moves up without the organizer
    const freed = await getGameDetail(first, gameId);
    expect(freed).toMatchObject({ status: "open", spotsLeft: 1, waitlist: null });
    expect(freed.viewer.status).toBe("requested");

    await actOnParticipation(org, b.id, "approve");
    expect((await getGameDetail(second, gameId)).viewer.status).toBe("approved");
    expect(await waitlistFor(first, gameId)).toEqual({ count: 1, position: 1 });
  });

  it("tells the organizer once: who left, and that others wait for the spot", async () => {
    const { org, gameId, filler, spotId } = await fullGame();
    const { id } = await requestSpot(await createUser("Waiting P"), gameId);
    const unread = async () =>
      (
        await db
          .select({ kind: notifications.kind, actor: notifications.actorId })
          .from(notifications)
          .where(and(eq(notifications.profileId, org), isNull(notifications.readAt)))
      ).filter((n) => n.kind !== "spot_requested");
    await actOnParticipation(filler, spotId, "cancel");
    expect(await unread()).toEqual([{ kind: "spot_opened", actor: filler }]);
    await actOnParticipation(org, id, "approve");
    expect(await unread()).toEqual([]);
  });

  it("holds the requests that were pending when the game filled up", async () => {
    const { org, gameId } = await setup(2);
    const [early, picked] = await Promise.all(["Early", "Picked"].map(createUser));
    expect((await requestSpot(early, gameId)).waitlistPosition).toBeNull();
    const { id } = await requestSpot(picked, gameId);
    await actOnParticipation(org, id, "approve");
    expect(await waitlistFor(early, gameId)).toEqual({ count: 1, position: 1 });
  });
});

describe("the note with a request", () => {
  it("reaches the organizer, and a new request replaces it", async () => {
    const { org, gameId } = await setup();
    const player = await createUser("Note P");
    const noteOf = async () =>
      (await listRequestsForOrganizer(org, gameId)).find((r) => r.player.id === player)?.note;
    const { id } = await requestSpot(player, gameId, undefined, "I play in goal");
    expect(await noteOf()).toBe("I play in goal");
    await actOnParticipation(player, id, "cancel");
    await requestSpot(player, gameId);
    expect(await noteOf()).toBeNull();
  });
});

describe("listRequestsForOrganizer", () => {
  it("returns every row with the player's level for the sport, only to the organizer", async () => {
    const { org, gameId } = await setup();
    const player = await createUser("Leveled P");
    await setSportSkill(player, "football", "advanced");
    await requestSpot(player, gameId);

    const rows = await listRequestsForOrganizer(org, gameId);
    expect(rows.find((r) => r.player.id === player)).toMatchObject({
      status: "requested",
      level: "advanced",
      isOrganizer: false,
      player: { name: "Leveled P" },
    });
    expect(rows.find((r) => r.isOrganizer)?.status).toBe("approved");
    expect(await codeOf(listRequestsForOrganizer(player, gameId))).toBe("FORBIDDEN");
  });
});

// The race tests above depend on timing: if the two calls never overlap they pass without
// the lock. This one pins the lock deterministically by holding the game row ourselves.
describe("the game row lock", () => {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it("makes actOnParticipation wait until the game row is free", async () => {
    const { org, gameId } = await setup();
    const req = await requestSpot(await createUser("Waiting P"), gameId);

    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let held!: () => void;
    const locked = new Promise<void>((resolve) => (held = resolve));
    const holder = db.transaction(async (tx) => {
      await tx.select({ id: games.id }).from(games).where(eq(games.id, gameId)).for("update");
      held();
      await gate;
    });
    await Promise.race([locked, holder]); // a failed lock surfaces here instead of hanging

    const approve = actOnParticipation(org, req.id, "approve");
    const blocked = await Promise.race([
      approve.then(
        () => false,
        () => false,
      ),
      sleep(300).then(() => true),
    ]);
    expect(blocked).toBe(true);

    release();
    await holder;
    expect((await approve).status).toBe("approved");
  });
});
