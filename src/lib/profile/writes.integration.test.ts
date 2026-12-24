// src/lib/profile/writes.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { claimAccountType, getAccountType } from "@/lib/auth/account";
import { createUser, gameInput, hoursFromNow } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { getDisplayName, getGameDetail } from "@/lib/booking/reads";
import { setSportSkill } from "@/lib/booking/skills";
import { client, db } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";
import { getMySports, getProfile } from "./reads";
import { updateProfile } from "./writes";

afterAll(async () => {
  await client.end();
});

const read = (id: string) => getProfile({ id, email: `${id}@example.com` });
const names = async (id: string) => {
  const [row] = await db
    .select({ full: profiles.fullName, display: profiles.displayName })
    .from(profiles)
    .where(eq(profiles.id, id));
  return row;
};

describe("updateProfile name", () => {
  it("changes what other people see, also with a display name", async () => {
    const id = await createUser("Old Name"); // has a display name
    // months from now, out of the way of other tests' lists
    const game = await createGame(id, gameInput({ startsAt: hoursFromNow(2400) }));
    const viewer = await createUser("Somebody Else");

    await updateProfile(id, { name: "New Name" });
    expect((await read(id)).name).toBe("New Name");
    expect(await getDisplayName(id)).toBe("New Name");
    expect((await getGameDetail(viewer, game.id)).organizer.name).toBe("New Name");
    // the two names never disagree
    expect(await names(id)).toEqual({ full: "New Name", display: "New Name" });
  });

  it("adds no display name to an account without one", async () => {
    const id = await createUser("Old Name");
    await db.update(profiles).set({ displayName: null }).where(eq(profiles.id, id));
    await updateProfile(id, { name: "New Name" });
    expect((await read(id)).name).toBe("New Name");
    expect(await names(id)).toEqual({ full: "New Name", display: null });
  });
});

describe("updateProfile city", () => {
  it("sets, changes and clears the city, and leaves it alone when it isn't sent", async () => {
    const id = await createUser("City Player");
    const city = async () => (await read(id)).city?.key ?? null;
    await updateProfile(id, { city: "ganja" });
    expect(await city()).toBe("ganja");
    expect((await read(id)).name).toBe("City Player");
    await updateProfile(id, { city: "baku" });
    expect(await city()).toBe("baku");
    await updateProfile(id, { name: "Moved Player" });
    expect(await city()).toBe("baku");
    await updateProfile(id, { city: null });
    expect(await city()).toBeNull();
    expect((await read(id)).name).toBe("Moved Player");
  });

  it("refuses a city that doesn't exist, and then changes nothing", async () => {
    const id = await createUser("Lost Player");
    await updateProfile(id, { city: "ganja" });
    await expect(updateProfile(id, { name: "Half Saved", city: "atlantis" })).rejects.toMatchObject(
      { code: "INVALID_INPUT", status: 400 },
    );
    expect(await read(id)).toMatchObject({ name: "Lost Player", city: { key: "ganja" } });
  });
});

describe("updateProfile sports", () => {
  it("replaces, keeps and clears them", async () => {
    const id = await createUser("Sporty Player");
    const other = await createUser("Other Player");
    await updateProfile(other, { sports: ["gym"] });
    await updateProfile(id, { sports: ["football", "padel"] });
    expect((await read(id)).sports).toEqual(["football", "padel"]);
    await updateProfile(id, { sports: ["padel", "swimming"] });
    expect(await getMySports(id)).toEqual(["padel", "swimming"]);
    await updateProfile(id, { name: "Renamed Player" });
    expect(await getMySports(id)).toEqual(["padel", "swimming"]);
    await updateProfile(id, { sports: [] });
    expect(await getMySports(id)).toEqual([]);
    expect(await getMySports(other)).toEqual(["gym"]);
  });

  it("two saves at once leave one of them, not a mix", async () => {
    const id = await createUser("Double Tap");
    await Promise.all([
      updateProfile(id, { sports: ["football", "tennis"] }),
      updateProfile(id, { sports: ["gym"] }),
    ]);
    expect([["football", "tennis"], ["gym"]]).toContainEqual(await getMySports(id));
  });

  it("saves nothing when the city sent along is refused", async () => {
    const id = await createUser("Half Player");
    await expect(updateProfile(id, { sports: ["gym"], city: "atlantis" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(await getMySports(id)).toEqual([]);
  });
});

describe("updateProfile access", () => {
  it("refuses a venue account", async () => {
    const id = await createUser("Venue Owner");
    await db.transaction((tx) => claimAccountType(tx, id, "venue"));
    await expect(updateProfile(id, { name: "Player Now" })).rejects.toMatchObject({
      code: "WRONG_ACCOUNT_TYPE",
      status: 403,
    });
    expect((await names(id)).full).toBe("Venue Owner");
  });

  it("makes an undecided account a player, and changes nobody else", async () => {
    const id = await createUser("Undecided");
    const other = await createUser("Bystander");
    await updateProfile(id, { name: "Decided" });
    expect(await getAccountType(id)).toBe("player");
    expect(await names(other)).toEqual({ full: "Bystander", display: "Bystander" });
  });
});

describe("a level set from Profile", () => {
  it("is known when requesting a spot in that sport", async () => {
    const organizer = await createUser("Level Organizer");
    const player = await createUser("Level Player");
    const input = gameInput({ sport: "padel", startsAt: hoursFromNow(2400) });
    const game = await createGame(organizer, input);
    expect((await getGameDetail(player, game.id)).viewerLevel).toBeNull();
    await setSportSkill(player, "padel", "beginner");
    await setSportSkill(player, "padel", "amateur"); // and changed later
    expect((await getGameDetail(player, game.id)).viewerLevel).toBe("amateur");
    expect((await read(player)).levels.padel).toBe("amateur");
  });
});
