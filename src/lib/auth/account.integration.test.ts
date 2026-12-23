import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("server-only", () => ({}));

import { createUser, gameInput } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { requestSpot } from "@/lib/booking/participations";
import { setSportSkill } from "@/lib/booking/skills";
import { client, db } from "@/lib/db/client";
import { clientProfiles } from "@/lib/db/schema";
import { claimAccountType, getAccountType, requireAccountType } from "./account";
import { ensureClientProfile } from "./bootstrap";

afterAll(async () => {
  await client.end();
});

const WRONG_TYPE = { code: "WRONG_ACCOUNT_TYPE", status: 403 };

const claim = (id: string, type: "player" | "venue") =>
  db.transaction((tx) => claimAccountType(tx, id, type));

const markers = (id: string) =>
  db.select().from(clientProfiles).where(eq(clientProfiles.profileId, id));

describe("claimAccountType", () => {
  it("starts undecided; the first claim wins and repeating it is fine", async () => {
    const id = await createUser("First Claim");
    expect(await getAccountType(id)).toBeNull();

    await claim(id, "player");
    await claim(id, "player");
    await expect(claim(id, "venue")).rejects.toMatchObject(WRONG_TYPE);
    expect(await getAccountType(id)).toBe("player");
  });

  it("two devices choosing at once cannot produce both", async () => {
    for (let round = 0; round < 10; round++) {
      const id = await createUser(`Racing Claim ${round}`);
      const [player, venue] = await Promise.allSettled([claim(id, "player"), claim(id, "venue")]);
      const winners = [player, venue].filter((r) => r.status === "fulfilled");
      expect(winners).toHaveLength(1);
      expect(await getAccountType(id)).toBe(player.status === "fulfilled" ? "player" : "venue");
    }
  });

  // An account made while the release before this one was still running has no type yet,
  // but may already have games.
  it("an account that already plays cannot become a venue", async () => {
    const id = await createUser("Already Plays");
    await db.insert(clientProfiles).values({ profileId: id });
    await expect(claim(id, "venue")).rejects.toMatchObject(WRONG_TYPE);
    expect(await getAccountType(id)).toBeNull();
    await claim(id, "player");
  });
});

describe("requireAccountType", () => {
  it("accepts only that type, and changes nothing", async () => {
    const id = await createUser("Required Type");
    await expect(requireAccountType(id, "venue")).rejects.toMatchObject(WRONG_TYPE);
    expect(await getAccountType(id)).toBeNull();
    await claim(id, "venue");
    await expect(requireAccountType(id, "venue")).resolves.toBeUndefined();
    await expect(requireAccountType(id, "player")).rejects.toMatchObject(WRONG_TYPE);
  });
});

describe("ensureClientProfile", () => {
  it("makes an undecided account a player", async () => {
    const id = await createUser("New Player");
    await ensureClientProfile(id);
    expect(await getAccountType(id)).toBe("player");
    expect(await markers(id)).toHaveLength(1);
  });

  it("adds a missing marker to an account that is already a player", async () => {
    const id = await createUser("Unmarked Player");
    await claim(id, "player");
    await ensureClientProfile(id);
    expect(await markers(id)).toHaveLength(1);
  });

  it("refuses a venue account and leaves no marker", async () => {
    const id = await createUser("Venue Account");
    await claim(id, "venue");
    await expect(ensureClientProfile(id)).rejects.toMatchObject(WRONG_TYPE);
    expect(await markers(id)).toHaveLength(0);
  });
});

describe("a venue account in the core loop", () => {
  it("cannot create a game, request a spot or set a skill level", async () => {
    const organizer = await createUser("Core Loop Organizer");
    const { id: gameId } = await createGame(organizer, gameInput());
    const venue = await createUser("Core Loop Venue");
    await claim(venue, "venue");

    await expect(createGame(venue, gameInput())).rejects.toMatchObject(WRONG_TYPE);
    await expect(requestSpot(venue, gameId)).rejects.toMatchObject(WRONG_TYPE);
    await expect(setSportSkill(venue, "football", "beginner")).rejects.toMatchObject(WRONG_TYPE);
  });
});
