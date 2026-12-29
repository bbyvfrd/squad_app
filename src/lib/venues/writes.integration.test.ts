// src/lib/venues/writes.integration.test.ts
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { getAccountType } from "@/lib/auth/account";
import { createUser } from "@/lib/booking/booking.fixtures";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { venues } from "@/lib/db/schema";
import { getMyVenue, getVenue, getVenueProfile, listMyVenues, listVenues } from "./reads";
import { VENUE_CAP } from "./types";
import { createOwner, insertVenue, venueInput } from "./venues.fixtures";
import { createVenue, createVenueProfile, removeVenue, updateVenue } from "./writes";

afterAll(async () => {
  await client.end();
});

const FIRST = { businessName: "Sahil Sports", contactPhone: "+994005550101" };
const SECOND = { businessName: "Another Name", contactPhone: "1234" };

describe("createVenueProfile", () => {
  it("makes an undecided account a venue, with its business details", async () => {
    const id = await createUser("New Venue");
    await expect(createVenueProfile(id, FIRST)).resolves.toEqual({ existing: false });
    expect(await getAccountType(id)).toBe("venue");
    expect(await getVenueProfile(id)).toEqual(FIRST);
  });

  it("setup twice keeps the first details", async () => {
    const id = await createUser("Repeated Setup");
    await createVenueProfile(id, FIRST);
    await expect(createVenueProfile(id, SECOND)).resolves.toEqual({ existing: true });
    expect(await getVenueProfile(id)).toEqual(FIRST);
  });

  it("two setups at once make one profile", async () => {
    for (let round = 0; round < 5; round++) {
      const id = await createUser(`Racing Setup ${round}`);
      const results = await Promise.all([
        createVenueProfile(id, FIRST),
        createVenueProfile(id, SECOND),
      ]);
      expect(results.filter((r) => r.existing)).toHaveLength(1);
      expect(await getVenueProfile(id)).toEqual(results[0].existing ? SECOND : FIRST);
    }
  });

  it("refuses a player and leaves no profile behind", async () => {
    const id = await createUser("Player At Setup");
    await ensureClientProfile(id);
    await expect(createVenueProfile(id, FIRST)).rejects.toMatchObject({
      code: "WRONG_ACCOUNT_TYPE",
      status: 403,
    });
    expect(await getAccountType(id)).toBe("player");
    expect(await getVenueProfile(id)).toBeNull();
  });
});

const NOT_FOUND = { code: "NOT_FOUND", status: 404 };
const WRONG_TYPE = { code: "WRONG_ACCOUNT_TYPE", status: 403 };

async function ownerWith(count: number): Promise<string> {
  const owner = await createOwner();
  for (let i = 0; i < count; i++) await insertVenue(owner, { name: `Listed ${i}` });
  return owner;
}

async function newPlayer(): Promise<string> {
  const id = await createUser("Some Player");
  await ensureClientProfile(id);
  return id;
}

describe("createVenue", () => {
  it("puts the listing live with everything entered", async () => {
    const owner = await createOwner();
    const input = venueInput({
      sports: ["football", "running"],
      description: "Two pitches.",
      price: { amount: 80, unit: "hour" },
    });
    const { id, existing } = await createVenue(owner, input);
    expect(existing).toBe(false);
    await expect(getVenue(id)).resolves.toMatchObject({
      ...input,
      city: { key: "baku", name: "Baku" },
    });
  });

  it("the tenth and eleventh at once leave exactly ten", async () => {
    for (let round = 0; round < 3; round++) {
      const owner = await ownerWith(VENUE_CAP - 1);
      const results = await Promise.allSettled([
        createVenue(owner, venueInput({ name: "Tenth" })),
        createVenue(owner, venueInput({ name: "Eleventh" })),
      ]);
      const refused = results.filter((r) => r.status === "rejected");
      expect(refused).toHaveLength(1);
      expect(refused[0].reason).toMatchObject({ code: "VENUE_LIMIT", status: 409 });
      expect(await listMyVenues(owner)).toHaveLength(VENUE_CAP);
    }
  });

  it("has room again after one is removed", async () => {
    const owner = await ownerWith(VENUE_CAP);
    await expect(createVenue(owner, venueInput())).rejects.toMatchObject({ code: "VENUE_LIMIT" });
    await removeVenue(owner, (await listMyVenues(owner))[0].id);
    await expect(createVenue(owner, venueInput())).resolves.toMatchObject({ existing: false });
  });

  it("the same key twice makes one venue, in turn and in parallel", async () => {
    const owner = await createOwner();
    const key = newId();
    const first = await createVenue(owner, venueInput(), key.toUpperCase());
    expect(first).toEqual({ id: key, existing: false });
    await expect(createVenue(owner, venueInput(), key)).resolves.toEqual({
      id: key,
      existing: true,
    });
    const other = newId();
    const both = await Promise.all([
      createVenue(owner, venueInput(), other),
      createVenue(owner, venueInput(), other),
    ]);
    expect(both.map((r) => r.id)).toEqual([other, other]);
    expect(both.filter((r) => r.existing)).toHaveLength(1);
    expect(await listMyVenues(owner)).toHaveLength(2);
  });

  it("a retry of the tenth is not refused", async () => {
    const owner = await ownerWith(VENUE_CAP - 1);
    const key = newId();
    await createVenue(owner, venueInput(), key);
    await expect(createVenue(owner, venueInput(), key)).resolves.toEqual({
      id: key,
      existing: true,
    });
  });

  it("refuses someone else's key", async () => {
    const id = await insertVenue(await createOwner(), { name: "Theirs" });
    await expect(createVenue(await createOwner(), venueInput(), id)).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    await expect(getVenue(id)).resolves.toMatchObject({ name: "Theirs" });
  });

  it("refuses an unknown city", async () => {
    const owner = await createOwner();
    await expect(createVenue(owner, venueInput({ city: "atlantis" }))).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(await listMyVenues(owner)).toEqual([]);
  });

  it("a player cannot create or list own venues", async () => {
    const player = await newPlayer();
    await expect(createVenue(player, venueInput())).rejects.toMatchObject(WRONG_TYPE);
    await expect(listMyVenues(player)).rejects.toMatchObject(WRONG_TYPE);
  });
});

describe("listMyVenues", () => {
  it("lists only the owner's live venues, A to Z", async () => {
    const owner = await createOwner();
    await insertVenue(await createOwner(), { name: "Someone else's" });
    for (const name of ["Qala", "Xəzər", "Hilltop"]) await insertVenue(owner, { name });
    const removed = await insertVenue(owner, { name: "Gone" });
    await removeVenue(owner, removed);
    expect((await listMyVenues(owner)).map((v) => v.name)).toEqual(["Hilltop", "Xəzər", "Qala"]);
  });
});

describe("updateVenue", () => {
  it("replaces sports, amenities, price, city and description, and moves updatedAt", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner, {
      sports: ["football", "running"],
      description: "Old",
      price: { amount: 80, unit: "hour" },
    });
    const before = await getVenue(id);
    const input = venueInput({
      name: "Renamed",
      sports: ["running", "gym"],
      city: "ganja",
      amenities: ["parking", "cafe"],
      description: null,
      price: { amount: 5, unit: "visit" },
    });
    await updateVenue(owner, id, input);
    const after = await getMyVenue(owner, id);
    expect(after).toMatchObject({ ...input, sports: after.sports, city: { key: "ganja" } });
    expect([...after.sports].sort()).toEqual(["gym", "running"]);
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));

    await updateVenue(owner, id, venueInput({ price: null }));
    await expect(getVenue(id)).resolves.toMatchObject({ price: null });
  });

  it("refuses an unknown city and changes nothing", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    const before = await getVenue(id);
    await expect(
      updateVenue(owner, id, venueInput({ name: "New", city: "atlantis" })),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(await getVenue(id)).toEqual(before);
  });

  it("two edits at once end as one of them, not a mix", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner);
    await Promise.all([
      updateVenue(owner, id, venueInput({ name: "A", sports: ["gym", "tennis"] })),
      updateVenue(owner, id, venueInput({ name: "B", sports: ["padel", "tennis"] })),
    ]);
    const { name, sports } = await getVenue(id);
    expect([...sports].sort()).toEqual(name === "A" ? ["gym", "tennis"] : ["padel", "tennis"]);
  });
});

it("a removed venue is gone everywhere, but its row stays", async () => {
  const owner = await createOwner();
  const id = await insertVenue(owner, { name: "Zxqremoved" });
  await removeVenue(owner, id);
  await expect(getVenue(id)).rejects.toMatchObject(NOT_FOUND);
  await expect(getMyVenue(owner, id)).rejects.toMatchObject(NOT_FOUND);
  await expect(updateVenue(owner, id, venueInput())).rejects.toMatchObject(NOT_FOUND);
  await expect(removeVenue(owner, id)).rejects.toMatchObject(NOT_FOUND);
  expect(await listMyVenues(owner)).toEqual([]);
  expect((await listVenues({ q: "Zxqremoved" })).items.map((v) => v.id)).not.toContain(id);
  const [row] = await db.select().from(venues).where(eq(venues.id, id));
  expect(row).toMatchObject({ name: "Zxqremoved", deletedAt: expect.any(Date) });
});

it("someone else's venue is NOT_FOUND, and stays as it is", async () => {
  const id = await insertVenue(await createOwner(), { name: "Theirs" });
  const other = await createOwner();
  await expect(getMyVenue(other, id)).rejects.toMatchObject(NOT_FOUND);
  await expect(updateVenue(other, id, venueInput())).rejects.toMatchObject(NOT_FOUND);
  await expect(removeVenue(other, id)).rejects.toMatchObject(NOT_FOUND);
  await expect(getVenue(id)).resolves.toMatchObject({ name: "Theirs" });
});
