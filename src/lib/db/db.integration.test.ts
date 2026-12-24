import { afterAll, describe, expect, it } from "vitest";
import { and, count, eq } from "drizzle-orm";
import { createUser } from "@/lib/booking/booking.fixtures";
import { client, db } from "./client";
import { newId } from "./id";
import {
  cities,
  clientProfiles,
  clientSportSkills,
  games,
  participations,
  profiles,
  sports,
} from "./schema";

async function footballId(): Promise<number> {
  const [row] = await db.select().from(sports).where(eq(sports.key, "football"));
  return row.id;
}

afterAll(async () => {
  await client.end();
});

describe("sports seed", () => {
  it("seeds exactly the 8 fixed sports", async () => {
    const rows = await db.select().from(sports);
    expect(rows).toHaveLength(8);
    expect(rows.map((s) => s.key).sort()).toEqual([
      "basketball",
      "football",
      "gym",
      "padel",
      "running",
      "swimming",
      "tennis",
      "volleyball",
    ]);
  });
});

describe("handle_new_user trigger", () => {
  it("creates a profiles row from auth.users metadata", async () => {
    const id = await createUser("Trigger User");
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, id));
    expect(profile?.displayName).toBe("Trigger User");
  });
});

describe("client_profiles", () => {
  it("accepts a client profile with no role flags (any client can play and organize)", async () => {
    const u = await createUser("Client");
    await db.insert(clientProfiles).values({ profileId: u });
    const [row] = await db.select().from(clientProfiles).where(eq(clientProfiles.profileId, u));
    expect(row?.profileId).toBe(u);
  });
});

describe("constraints", () => {
  it("blocks a duplicate (game_id, player_id) participation", async () => {
    const organizer = await createUser("Org");
    await db.insert(clientProfiles).values({ profileId: organizer });
    const player = await createUser("Player");
    await db.insert(clientProfiles).values({ profileId: player });

    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: organizer,
      sportId: await footballId(),
      title: "Sunday football",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 10,
    });

    await db.insert(participations).values({ id: newId(), gameId, playerId: player });
    await expect(
      db.insert(participations).values({ id: newId(), gameId, playerId: player }),
    ).rejects.toThrow();
  });

  it("rejects a game with capacity <= 0", async () => {
    const organizer = await createUser("Org2");
    await db.insert(clientProfiles).values({ profileId: organizer });
    await expect(
      db.insert(games).values({
        id: newId(),
        organizerId: organizer,
        sportId: await footballId(),
        title: "Bad capacity",
        startsAt: new Date(Date.now() + 86_400_000),
        capacity: 0,
      }),
    ).rejects.toThrow();
  });
});

describe("derived spots-remaining", () => {
  it("counts approved participations for a game", async () => {
    const organizer = await createUser("Org3");
    await db.insert(clientProfiles).values({ profileId: organizer });
    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: organizer,
      sportId: await footballId(),
      title: "Counting",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 5,
    });

    const p1 = await createUser("P1");
    await db.insert(clientProfiles).values({ profileId: p1 });
    const p2 = await createUser("P2");
    await db.insert(clientProfiles).values({ profileId: p2 });

    await db
      .insert(participations)
      .values({ id: newId(), gameId, playerId: p1, status: "approved" });
    await db
      .insert(participations)
      .values({ id: newId(), gameId, playerId: p2, status: "requested" });

    const [{ approved }] = await db
      .select({ approved: count() })
      .from(participations)
      .where(and(eq(participations.gameId, gameId), eq(participations.status, "approved")));
    expect(approved).toBe(1);
  });
});

describe("cities seed", () => {
  it("seeds the expected cities", async () => {
    const rows = await db.select().from(cities);
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(rows.map((c) => c.key)).toContain("baku");
  });
});

describe("handle_new_user trigger (full_name)", () => {
  it("populates full_name from auth metadata", async () => {
    const id = await createUser("Aydan Mammadova");
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, id));
    expect(profile?.fullName).toBe("Aydan Mammadova");
  });
});

describe("client_sport_skills", () => {
  it("stores one level per (player, sport) and rejects a duplicate", async () => {
    const u = await createUser("Skilled");
    await db.insert(clientProfiles).values({ profileId: u });
    const sport = await footballId();
    await db
      .insert(clientSportSkills)
      .values({ profileId: u, sportId: sport, skillLevel: "amateur" });
    await expect(
      db.insert(clientSportSkills).values({ profileId: u, sportId: sport, skillLevel: "advanced" }),
    ).rejects.toThrow();
  });
});

describe("games timing + skill", () => {
  it("rejects ends_at on or before starts_at, accepts a later ends_at", async () => {
    const organizer = await createUser("Timer");
    await db.insert(clientProfiles).values({ profileId: organizer });
    const sport = await footballId();
    const starts = new Date(Date.now() + 86_400_000);
    await expect(
      db.insert(games).values({
        id: newId(),
        organizerId: organizer,
        sportId: sport,
        title: "Bad end",
        startsAt: starts,
        endsAt: new Date(starts.getTime() - 3_600_000),
        capacity: 8,
      }),
    ).rejects.toThrow();
    await expect(
      db.insert(games).values({
        id: newId(),
        organizerId: organizer,
        sportId: sport,
        title: "Equal end",
        startsAt: starts,
        endsAt: starts,
        capacity: 8,
      }),
    ).rejects.toThrow();
    await db.insert(games).values({
      id: newId(),
      organizerId: organizer,
      sportId: sport,
      title: "Good end",
      startsAt: starts,
      endsAt: new Date(starts.getTime() + 3_600_000),
      capacity: 8,
      skillLevel: "advanced",
    });
  });
});

describe("skill is advisory (no DB gate)", () => {
  it("allows a participation even when the player's level is below the game's", async () => {
    const organizer = await createUser("Org");
    await db.insert(clientProfiles).values({ profileId: organizer });
    const sport = await footballId();
    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: organizer,
      sportId: sport,
      title: "Advanced game",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 8,
      skillLevel: "advanced",
    });

    const player = await createUser("Beginner");
    await db.insert(clientProfiles).values({ profileId: player });
    await db
      .insert(clientSportSkills)
      .values({ profileId: player, sportId: sport, skillLevel: "beginner" });

    // No DB constraint compares skill — the request is allowed; the organizer decides.
    await db.insert(participations).values({ id: newId(), gameId, playerId: player });
    const [{ n }] = await db
      .select({ n: count() })
      .from(participations)
      .where(eq(participations.gameId, gameId));
    expect(n).toBe(1);
  });
});

describe("participations.cancelled_by (migration 0006)", () => {
  it("is set exactly when the status is cancelled", async () => {
    const organizerId = await createUser("Organizer 0006");
    await db.insert(clientProfiles).values({ profileId: organizerId });
    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId,
      sportId: await footballId(),
      title: "Migration 0006",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 4,
    });
    const playerId = await createUser("Player 0006");
    const id = newId();

    await expect(
      db.insert(participations).values({ id, gameId, playerId, status: "cancelled" }),
    ).rejects.toThrow();
    await db
      .insert(participations)
      .values({ id, gameId, playerId, status: "cancelled", cancelledBy: "player" });
    await expect(
      db.update(participations).set({ status: "requested" }).where(eq(participations.id, id)),
    ).rejects.toThrow();
  });
});
