// src/lib/booking/reads.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { games, participations, profiles, sports } from "@/lib/db/schema";
import { encodeCursor } from "./cursor";
import { createUser, gameInput } from "./booking.fixtures";
import { BookingError } from "./errors";
import { cancelGame, createGame } from "./games";
import { actOnParticipation, requestSpot } from "./participations";
import {
  getDisplayName,
  getGameDetail,
  getGameInvite,
  getNextGame,
  listMyGames,
  listOpenGames,
} from "./reads";

afterAll(async () => {
  await client.end();
});

const ZERO_ID = "00000000-0000-0000-0000-000000000000";
const iso = (ms: number): string => new Date(ms).toISOString();
// The dev DB is shared and accumulates rows, so paging tests pick a millisecond-random
// slot far in the future and page with a cursor that starts just before it. They then
// depend only on their own rows, on an empty (CI) database and on a full one alike.
const randomSlot = (): number => Date.now() + 2000 * 3_600_000 + Math.floor(Math.random() * 1e10);
const cursorBefore = (ms: number): string => encodeCursor({ startsAt: iso(ms - 1), id: ZERO_ID });

describe("getGameDetail", () => {
  it("puts the organizer first in the roster and reports the viewer's role", async () => {
    const org = await createUser("Elvin Detail");
    const player = await createUser("Farid Detail");
    const { id } = await createGame(org, gameInput({ capacity: 4, notes: "Bibs provided" }));

    const asOrg = await getGameDetail(org, id);
    expect(asOrg).toMatchObject({
      confirmedCount: 1,
      spotsLeft: 3,
      status: "open",
      started: false,
      notes: "Bibs provided",
      pendingCount: 0,
      viewer: { role: "organizer" },
      organizer: { id: org, name: "Elvin Detail" },
    });
    expect(asOrg.roster.map((p) => p.id)).toEqual([org]);

    const asPlayer = await getGameDetail(player, id);
    expect(asPlayer.viewer).toEqual({
      role: "player",
      participationId: null,
      status: null,
      cancelledBy: null,
      change: null,
    });
    expect(asPlayer.pendingCount).toBeNull();
    expect(asPlayer.viewerLevel).toBeNull();
  });

  it("scopes the viewer and the pending count to the caller", async () => {
    const org = await createUser("Scope Organizer");
    const playerA = await createUser("Scope Player A");
    const playerB = await createUser("Scope Player B");
    const { id } = await createGame(org, gameInput({ capacity: 4 }));
    const requestId = newId();
    await db
      .insert(participations)
      .values({ id: requestId, gameId: id, playerId: playerA, status: "requested" });

    const asA = await getGameDetail(playerA, id);
    expect(asA.viewer).toEqual({
      role: "player",
      participationId: requestId,
      status: "requested",
      cancelledBy: null,
      change: null,
    });
    expect(asA.pendingCount).toBeNull();

    // A third party sees nothing of A's request, neither on the viewer nor in the counts.
    const asB = await getGameDetail(playerB, id);
    expect(asB.viewer).toEqual({
      role: "player",
      participationId: null,
      status: null,
      cancelledBy: null,
      change: null,
    });
    expect(asB.pendingCount).toBeNull();

    const asOrg = await getGameDetail(org, id);
    expect(asOrg.pendingCount).toBe(1);
    expect(asOrg.viewer).toMatchObject({ role: "organizer", status: "approved" });
  });

  it("shows display_name over full_name and falls back when it is empty", async () => {
    const org = await createUser("Organizer Fullname");
    const { id } = await createGame(org, gameInput());

    await db.update(profiles).set({ displayName: "Coach Lee" }).where(eq(profiles.id, org));
    const named = await getGameDetail(org, id);
    expect(named.organizer.name).toBe("Coach Lee");
    expect(named.roster[0]?.name).toBe("Coach Lee");
    expect(named.going[0]?.name).toBe("Coach Lee");

    await db.update(profiles).set({ displayName: null }).where(eq(profiles.id, org));
    expect((await getGameDetail(org, id)).organizer.name).toBe("Organizer Fullname");
  });

  it("is NOT_FOUND for unknown or deleted games", async () => {
    const org = await createUser("Ghost Detail");
    await expect(getGameDetail(org, "0198f1b2-7c3a-7d4e-8f00-123456789abc")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const { id } = await createGame(org, gameInput());
    await db.update(games).set({ deletedAt: new Date() }).where(eq(games.id, id));
    await expect(getGameDetail(org, id)).rejects.toBeInstanceOf(BookingError);
  });
});

describe("getGameInvite", () => {
  it("shows a stranger the game, and nothing about the people in it", async () => {
    const organizer = await createUser("Elvin Secretname");
    const player = await createUser("Leyla Hiddenname");
    const { id } = await createGame(
      organizer,
      gameInput({ city: "ganja", notes: "Call me on 050", capacity: 3 }),
    );
    await db
      .insert(participations)
      .values({ id: newId(), gameId: id, playerId: player, status: "approved" });

    const invite = await getGameInvite(id);
    expect(invite).toMatchObject({
      id,
      title: "Test Pickup",
      city: { key: "ganja" },
      confirmedCount: 2,
      spotsLeft: 1,
      status: "open",
      organizerFirstName: "Elvin",
    });
    // The whole list, so that a new field has to be decided on here.
    expect(Object.keys(invite).sort()).toEqual([
      "capacity",
      "city",
      "confirmedCount",
      "endsAt",
      "id",
      "locationText",
      "organizerFirstName",
      "skillLevel",
      "sport",
      "spotsLeft",
      "started",
      "startsAt",
      "status",
      "title",
      "venue",
    ]);
    const text = JSON.stringify(invite);
    for (const secret of ["Secretname", "Leyla", "050", organizer, player]) {
      expect(text).not.toContain(secret);
    }
  });

  it("is NOT_FOUND for a deleted game", async () => {
    const organizer = await createUser("Org");
    const { id } = await createGame(organizer, gameInput());
    await db.update(games).set({ deletedAt: new Date() }).where(eq(games.id, id));
    await expect(getGameInvite(id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("listOpenGames", () => {
  it("lists the games of several sports", async () => {
    const org = await createUser("Org");
    const slot = randomSlot();
    const make = async (sport: "padel" | "gym" | "tennis", i: number) =>
      (await createGame(org, gameInput({ sport, startsAt: iso(slot + i) }))).id;
    const ids = [await make("padel", 0), await make("tennis", 1), await make("gym", 2)];
    const { items } = await listOpenGames(org, {
      sports: ["padel", "gym"],
      cursor: cursorBefore(slot),
      limit: 2,
    });
    expect(items.map((g) => g.id)).toEqual([ids[0], ids[2]]);
  });

  it("pages open upcoming games of the sport by keyset, soonest first", async () => {
    const org = await createUser("Swim Organizer");
    const base = randomSlot();
    // a < c < b by one millisecond each; c is cancelled and must be skipped.
    const a = await createGame(org, gameInput({ sport: "swimming", startsAt: iso(base) }));
    const c = await createGame(org, gameInput({ sport: "swimming", startsAt: iso(base + 1) }));
    const b = await createGame(org, gameInput({ sport: "swimming", startsAt: iso(base + 2) }));
    await cancelGame(org, c.id);

    const first = await listOpenGames(org, {
      sport: "swimming",
      cursor: cursorBefore(base),
      limit: 1,
    });
    expect(first.items.map((g) => g.id)).toEqual([a.id]);
    expect(first.nextCursor).toBe(encodeCursor({ startsAt: iso(base), id: a.id }));

    const second = await listOpenGames(org, {
      sport: "swimming",
      cursor: first.nextCursor!,
      limit: 1,
    });
    expect(second.items.map((g) => g.id)).toEqual([b.id]);
  });

  it("breaks a startsAt tie by id and returns each game exactly once", async () => {
    const org = await createUser("Padel Tie Organizer");
    const slot = randomSlot();
    const t1 = await createGame(org, gameInput({ sport: "padel", startsAt: iso(slot) }));
    const t2 = await createGame(org, gameInput({ sport: "padel", startsAt: iso(slot) }));
    const [lowId, highId] = [t1.id, t2.id].sort();

    const first = await listOpenGames(org, {
      sport: "padel",
      cursor: cursorBefore(slot),
      limit: 1,
    });
    expect(first.items.map((g) => g.id)).toEqual([lowId]);
    expect(first.nextCursor).not.toBeNull();

    const second = await listOpenGames(org, {
      sport: "padel",
      cursor: first.nextCursor!,
      limit: 1,
    });
    expect(second.items.map((g) => g.id)).toEqual([highId]);
  });

  it("never lists a game that already started", async () => {
    const org = await createUser("Past Swim Organizer");
    const [sport] = await db
      .select({ id: sports.id })
      .from(sports)
      .where(eq(sports.key, "swimming"));
    const pastStart = Date.now() - 3_600_000 - Math.floor(Math.random() * 1e6);
    const pastId = newId();
    await db.insert(games).values({
      id: pastId,
      organizerId: org,
      sportId: sport!.id,
      title: "Past swim",
      startsAt: new Date(pastStart),
      capacity: 4,
    });

    // The cursor sits just before the past game, so it is the first row the keyset
    // window reaches; only the upcoming filter keeps it out.
    const page = await listOpenGames(org, {
      sport: "swimming",
      cursor: cursorBefore(pastStart),
      limit: 5,
    });
    expect(page.items.map((g) => g.id)).not.toContain(pastId);
  });

  it("rejects a garbage cursor", async () => {
    const org = await createUser("Cursor Organizer");
    await expect(listOpenGames(org, { cursor: "garbage" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
  });
});

describe("listMyGames", () => {
  it("separates hosting from playing and never lists the organizer as playing", async () => {
    const org = await createUser("Host Mine");
    const player = await createUser("Player Mine");
    const { id } = await createGame(org, gameInput());
    await db
      .insert(participations)
      .values({ id: newId(), gameId: id, playerId: player, status: "requested" });

    const hosting = await listMyGames(org, { role: "hosting", when: "upcoming" });
    expect(hosting.find((g) => g.id === id)?.pendingCount).toBe(1);
    const orgPlaying = await listMyGames(org, { role: "playing", when: "upcoming" });
    expect(orgPlaying.map((g) => g.id)).not.toContain(id);
    const playing = await listMyGames(player, { role: "playing", when: "upcoming" });
    expect(playing.find((g) => g.id === id)?.viewer.status).toBe("requested");
  });
});

describe("listMyGames past and playing", () => {
  it("splits upcoming from past at the start instant, past newest first", async () => {
    const org = await createUser("Past Mine");
    const base = randomSlot();
    const early = await createGame(org, gameInput({ startsAt: iso(base) }));
    const late = await createGame(org, gameInput({ startsAt: iso(base + 1000) }));
    const next = await createGame(org, gameInput({ startsAt: iso(base + 1001) }));
    const ids = async (when: "upcoming" | "past", now: number) =>
      (await listMyGames(org, { role: "hosting", when }, new Date(now))).map((g) => g.id);

    // a game starting exactly now has started
    expect(await ids("past", base + 1000)).toEqual([late.id, early.id]);
    expect(await ids("upcoming", base + 1000)).toEqual([next.id]);
  });

  it("lists an approved player's game under playing", async () => {
    const org = await createUser("Approve Host");
    const player = await createUser("Approve Player");
    const { id } = await createGame(org, gameInput());
    await db
      .insert(participations)
      .values({ id: newId(), gameId: id, playerId: player, status: "approved" });

    const playing = await listMyGames(player, { role: "playing", when: "upcoming" });
    expect(playing.find((g) => g.id === id)?.viewer.status).toBe("approved");
    const hosting = await listMyGames(player, { role: "hosting", when: "upcoming" });
    expect(hosting.map((g) => g.id)).not.toContain(id);
  });
});

describe("listMyGames activeOnly", () => {
  it("keeps only requested and approved, and applies the limit after that", async () => {
    const org = await createUser("Active Host");
    const player = await createUser("Active Player");
    const base = randomSlot();
    // soonest first: the two the player is out of come before the two active ones
    const statuses = ["declined", "cancelled", "requested", "approved"] as const;
    const ids: string[] = [];
    for (const [i, status] of statuses.entries()) {
      const { id } = await createGame(org, gameInput({ startsAt: iso(base + i) }));
      await db.insert(participations).values({
        id: newId(),
        gameId: id,
        playerId: player,
        status,
        cancelledBy: status === "cancelled" ? "player" : null,
      });
      ids.push(id);
    }
    const read = async (activeOnly?: boolean) =>
      (await listMyGames(player, { role: "playing", when: "upcoming", activeOnly, limit: 2 })).map(
        (g) => g.id,
      );

    expect(await read(true)).toEqual(ids.slice(2));
    expect(await read()).toEqual(ids.slice(0, 2));
  });
});

describe("getNextGame", () => {
  it("is the soonest game with a confirmed spot, hosting or playing", async () => {
    const org = await createUser("Next Org");
    const me = await createUser("Next Me");
    expect(await getNextGame(me)).toBeNull();
    const at = (hours: number) => gameInput({ startsAt: iso(Date.now() + hours * 3_600_000) });

    const mine = await createGame(me, at(72));
    const theirs = await createGame(org, at(48));
    const cancelled = await createGame(me, at(12));
    await cancelGame(me, cancelled.id);
    const { id } = await requestSpot(me, theirs.id);
    expect(await getNextGame(me)).toMatchObject({ id: mine.id, viewer: { role: "organizer" } });

    await actOnParticipation(org, id, "approve");
    expect(await getNextGame(me)).toMatchObject({ id: theirs.id, viewer: { status: "approved" } });
    // once that one has started, the next in line
    const later = new Date(Date.now() + 50 * 3_600_000);
    expect((await getNextGame(me, later))?.id).toBe(mine.id);
  });
});

describe("getDisplayName", () => {
  it("prefers the display name", async () => {
    const id = await createUser("Leyla Name");
    expect(await getDisplayName(id)).toBe("Leyla Name");
  });

  it("uses display_name when it differs from full_name, else falls back to full_name", async () => {
    const id = await createUser("Leyla Fullname");
    await db.update(profiles).set({ displayName: "Lee" }).where(eq(profiles.id, id));
    expect(await getDisplayName(id)).toBe("Lee");

    await db.update(profiles).set({ displayName: null }).where(eq(profiles.id, id));
    expect(await getDisplayName(id)).toBe("Leyla Fullname");

    await db.update(profiles).set({ displayName: "   " }).where(eq(profiles.id, id));
    expect(await getDisplayName(id)).toBe("Leyla Fullname");
  });
});
