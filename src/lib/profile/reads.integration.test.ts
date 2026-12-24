// src/lib/profile/reads.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { claimAccountType, getAccountType } from "@/lib/auth/account";
import { createUser, gameInput, hoursFromNow } from "@/lib/booking/booking.fixtures";
import { cancelGame, createGame } from "@/lib/booking/games";
import { actOnParticipation, requestSpot } from "@/lib/booking/participations";
import { setSportSkill } from "@/lib/booking/skills";
import type { SportKey } from "@/lib/booking/types";
import { client, db } from "@/lib/db/client";
import { cities, clientProfiles, profiles } from "@/lib/db/schema";
import { avatarOf, avatarUrl } from "./avatars";
import { getProfile } from "./reads";

afterAll(async () => {
  await client.end();
});

// Games are made for months from now, out of the way of other tests' lists, and the profile
// is read as of a day later, when they have started.
const START = hoursFromNow(2400);
const at = (hours: number) => new Date(Date.parse(START) + hours * 3_600_000);

const read = (id: string, now = at(24)) => getProfile({ id, email: `${id}@example.com` }, now);

const host = async (id: string, sport: SportKey = "football", startsAt = at(0)) =>
  (await createGame(id, gameInput({ sport, startsAt: startsAt.toISOString() }))).id;

async function confirmedSpot(player: string, organizer: string, gameId: string) {
  const { id } = await requestSpot(player, gameId);
  await actOnParticipation(organizer, id, "approve");
  return id;
}

const NONE = {
  football: null,
  basketball: null,
  tennis: null,
  volleyball: null,
  padel: null,
  running: null,
  gym: null,
  swimming: null,
};

describe("getProfile details", () => {
  it("is a normal, empty profile for a new player", async () => {
    const id = await createUser("New Player");
    const avatar = avatarOf(id, null);
    expect(await read(id)).toEqual({
      name: "New Player",
      email: `${id}@example.com`,
      picture: avatarUrl(avatar),
      avatar,
      hasPhoto: false,
      city: null,
      sports: [],
      levels: NONE,
      stats: { played: 0, hosted: 0, mostPlayed: null },
    });
  });

  it("has the saved city and a level for each sport that has one", async () => {
    const id = await createUser("Settled Player");
    await setSportSkill(id, "padel", "advanced");
    await setSportSkill(id, "gym", "beginner");
    const [ganja] = await db.select().from(cities).where(eq(cities.key, "ganja"));
    await db.update(profiles).set({ cityId: ganja.id }).where(eq(profiles.id, id));

    const profile = await read(id);
    expect(profile.city).toEqual({ key: "ganja", name: ganja.name });
    expect(profile.levels).toEqual({ ...NONE, padel: "advanced", gym: "beginner" });
  });

  it("shows the name other people see", async () => {
    const id = await createUser("Full Name");
    await db.update(profiles).set({ displayName: "Shown Name" }).where(eq(profiles.id, id));
    expect((await read(id)).name).toBe("Shown Name");
    await db.update(profiles).set({ displayName: " " }).where(eq(profiles.id, id));
    expect((await read(id)).name).toBe("Full Name");
  });
});

describe("getProfile access", () => {
  it("refuses a venue account", async () => {
    const id = await createUser("Venue Owner");
    await db.transaction((tx) => claimAccountType(tx, id, "venue"));
    await expect(read(id)).rejects.toMatchObject({ code: "WRONG_ACCOUNT_TYPE", status: 403 });
  });

  it("writes nothing: an undecided account stays undecided", async () => {
    const id = await createUser("Undecided");
    expect((await read(id)).name).toBe("Undecided");
    expect(await getAccountType(id)).toBeNull();
    const markers = await db.select().from(clientProfiles).where(eq(clientProfiles.profileId, id));
    expect(markers).toEqual([]);
  });
});

describe("getProfile stats", () => {
  it("counts confirmed spots once the game started, hosted games included", async () => {
    const player = await createUser("Stats Player");
    const org = await createUser("Stats Organizer");
    await host(player, "tennis");
    const joined = await host(org, "tennis");
    await confirmedSpot(player, org, joined);
    await requestSpot(player, await host(org)); // never decided
    await host(player, "tennis", at(48)); // not started yet

    expect((await read(player)).stats).toEqual({ played: 2, hosted: 1, mostPlayed: "tennis" });
    // the organizer has the game with the player and the undecided one
    expect((await read(org)).stats).toMatchObject({ played: 2, hosted: 2 });
  });

  it("counts a game from its start time, not before", async () => {
    const id = await createUser("On The Dot");
    await host(id);
    expect((await read(id, new Date(at(0).getTime() - 1))).stats.played).toBe(0);
    expect((await read(id, at(0))).stats).toEqual({ played: 1, hosted: 1, mostPlayed: "football" });
  });

  const NOTHING = { played: 0, hosted: 0, mostPlayed: null };

  it("is empty with only cancelled games", async () => {
    const player = await createUser("Rained Off Player");
    const org = await createUser("Rained Off Organizer");
    await cancelGame(player, await host(player));
    const off = await host(org);
    await confirmedSpot(player, org, off);
    await cancelGame(org, off);
    expect((await read(player)).stats).toEqual(NOTHING);
  });

  it("is empty with only declined requests, and with lost spots", async () => {
    const player = await createUser("Unlucky Player");
    const org = await createUser("Unlucky Organizer");
    const declined = await requestSpot(player, await host(org));
    await actOnParticipation(org, declined.id, "decline");
    expect((await read(player)).stats).toEqual(NOTHING);

    const removed = await confirmedSpot(player, org, await host(org));
    await actOnParticipation(org, removed, "remove");
    const left = await confirmedSpot(player, org, await host(org));
    await actOnParticipation(player, left, "cancel");
    expect((await read(player)).stats).toEqual(NOTHING);
  });

  it("the most played sport has the most games, and in a tie the latest one", async () => {
    const id = await createUser("Many Sports");
    await host(id, "padel", at(0));
    await host(id, "running", at(2));
    await host(id, "padel", at(3));
    await host(id, "running", at(4));
    await host(id, "swimming", at(5));
    const mostPlayed = async (now: Date) => (await read(id, now)).stats.mostPlayed;
    expect(await mostPlayed(at(3))).toBe("padel"); // 2 to 1
    expect(await mostPlayed(at(6))).toBe("running"); // 2 each, running last
  });
});
