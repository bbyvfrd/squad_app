// src/lib/booking/reads.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { games, participations } from "@/lib/db/schema";
import { createUser, gameInput, hoursFromNow } from "./booking.fixtures";
import { BookingError } from "./errors";
import { cancelGame, createGame } from "./games";
import { getDisplayName, getGameDetail, listMyGames, listOpenGames } from "./reads";

afterAll(async () => {
  await client.end();
});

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
    });
    expect(asPlayer.pendingCount).toBeNull();
    expect(asPlayer.viewerLevel).toBeNull();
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

describe("listOpenGames", () => {
  it("shows open upcoming games of the sport, soonest first, across pages", async () => {
    const org = await createUser("Swim Organizer");
    const a = await createGame(org, gameInput({ sport: "swimming", startsAt: hoursFromNow(900) }));
    const b = await createGame(org, gameInput({ sport: "swimming", startsAt: hoursFromNow(901) }));
    const c = await createGame(org, gameInput({ sport: "swimming", startsAt: hoursFromNow(902) }));
    await cancelGame(org, c.id);
    const pastId = newId();
    await db.insert(games).values({
      id: pastId,
      organizerId: org,
      sportId: (await db.select({ id: games.sportId }).from(games).where(eq(games.id, a.id)))[0]
        .sportId,
      title: "Past swim",
      startsAt: new Date(Date.now() - 3_600_000),
      capacity: 4,
    });

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listOpenGames(org, { sport: "swimming", cursor, limit: 2 });
      seen.push(...page.items.map((g) => g.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    expect(seen.indexOf(a.id)).toBeGreaterThanOrEqual(0);
    expect(seen.indexOf(a.id)).toBeLessThan(seen.indexOf(b.id));
    expect(seen).not.toContain(c.id);
    expect(seen).not.toContain(pastId);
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

describe("getDisplayName", () => {
  it("prefers the display name", async () => {
    const id = await createUser("Leyla Name");
    expect(await getDisplayName(id)).toBe("Leyla Name");
  });
});
