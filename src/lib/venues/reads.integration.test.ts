// src/lib/venues/reads.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createUser } from "@/lib/booking/booking.fixtures";
import { eq } from "drizzle-orm";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { venueOwnerProfiles, venues } from "@/lib/db/schema";
import { getVenue, getVenueProfile, hasLiveVenues, listCities, listVenues } from "./reads";
import { createOwner, insertVenue } from "./venues.fixtures";

afterAll(async () => {
  await client.end();
});

describe("getVenueProfile", () => {
  it("reads one owner's business details, or null", async () => {
    const owner = await createUser("Profile Owner");
    const other = await createUser("Profile Stranger");
    await db
      .insert(venueOwnerProfiles)
      .values({ profileId: owner, businessName: "Sahil Sports", contactPhone: "+994005550101" });

    await expect(getVenueProfile(owner)).resolves.toEqual({
      businessName: "Sahil Sports",
      contactPhone: "+994005550101",
    });
    await expect(getVenueProfile(other)).resolves.toBeNull();
  });
});

describe("listCities", () => {
  it("lists every city in display order, with the centre its map starts at", async () => {
    const items = await listCities();
    expect(items.map((c) => c.key)).toEqual([
      "baku",
      "ganja",
      "sumqayit",
      "mingachevir",
      "lankaran",
      "shaki",
      "yevlakh",
      "nakhchivan",
      "shirvan",
      "khirdalan",
    ]);
    expect(items[0]).toEqual({
      key: "baku",
      name: "Baku",
      center: { lat: 40.3797, lng: 49.8486 },
    });
    expect(items.every((c) => c.center)).toBe(true);
  });
});

describe("getVenue", () => {
  it("reads a listing, with its sports and amenities in the app's order", async () => {
    const owner = await createOwner();
    const id = await insertVenue(owner, {
      name: "Gənclik Court",
      sports: ["tennis", "football", "gym"],
      city: "ganja",
      amenities: ["cafe", "showers"],
      description: "Two pitches.",
      price: { amount: 80, unit: "hour" },
    });
    const venue = await getVenue(id);
    expect(venue).toEqual({
      id,
      name: "Gənclik Court",
      sports: ["football", "tennis", "gym"],
      city: { key: "ganja", name: "Ganja" },
      address: "12 Shore Street, Sabail",
      phone: "+994005550101",
      description: "Two pitches.",
      price: { amount: 80, unit: "hour" },
      amenities: ["showers", "cafe"],
      photos: [],
      point: null,
      googlePlace: null,
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/),
    });
  });

  it("has a null price and description when they are not set", async () => {
    const id = await insertVenue(await createOwner());
    await expect(getVenue(id)).resolves.toMatchObject({ price: null, description: null });
  });

  it("is NOT_FOUND for an unknown or removed venue", async () => {
    const id = await insertVenue(await createOwner());
    await db.update(venues).set({ deletedAt: new Date() }).where(eq(venues.id, id));
    await expect(getVenue(id)).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(getVenue(newId())).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

const remove = (id: string) =>
  db.update(venues).set({ deletedAt: new Date() }).where(eq(venues.id, id));

describe("hasLiveVenues", () => {
  it("is true while a venue is live", async () => {
    await insertVenue(await createOwner());
    await expect(hasLiveVenues()).resolves.toBe(true);
  });
});

// The database is shared, so each test puts its own word in its venues' names and searches
// for it. Hex, so folding leaves it alone.
describe("listVenues", () => {
  const word = () => newId().replaceAll("-", "").slice(-12);
  const names = async (q: Parameters<typeof listVenues>[0]) =>
    (await listVenues(q)).items.map((v) => v.name);

  it("sorts the way Azerbaijani does", async () => {
    const owner = await createOwner();
    const w = word();
    const order = ["Hilltop", "Xəzər", "Ildırım", "İdman", "Qala"].map((n) => `${n} ${w}`);
    for (const name of [...order].reverse()) await insertVenue(owner, { name });
    await expect(names({ q: w })).resolves.toEqual(order);
  });

  it("pages without repeats or gaps, also between two venues of one name", async () => {
    const owner = await createOwner();
    const w = word();
    for (const n of ["Əlvan", "Same", "Bridge", "Same", "Çay"]) {
      await insertVenue(owner, { name: `${n} ${w}` });
    }
    const whole = await listVenues({ q: w });
    expect(whole.items).toHaveLength(5);
    expect(whole.nextCursor).toBeNull();

    const seen: string[] = [];
    const sizes: number[] = [];
    let cursor: string | undefined;
    do {
      const page = await listVenues({ q: w, limit: 2, cursor });
      seen.push(...page.items.map((v) => v.id));
      sizes.push(page.items.length);
      cursor = page.nextCursor ?? undefined;
    } while (cursor && sizes.length < 10);
    expect(sizes).toEqual([2, 2, 1]);
    expect(seen).toEqual(whole.items.map((v) => v.id));
    expect(new Set(seen).size).toBe(5);
  });

  it("rejects a cursor it did not make", async () => {
    await expect(listVenues({ cursor: "garbage" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
      status: 400,
    });
  });

  it("finds letters typed without marks, in any case", async () => {
    const owner = await createOwner();
    const w = word();
    await insertVenue(owner, { name: `Gənclik ${w}`, address: "8 Garden Road" });
    await insertVenue(owner, { name: `İdman ${w}`, address: "3 Üzeyir Street" });
    for (const q of [`genclik ${w}`, `GƏNCLİK ${w}`]) {
      await expect(names({ q })).resolves.toEqual([`Gənclik ${w}`]);
    }
    await expect(names({ q: `idman ${w}` })).resolves.toEqual([`İdman ${w}`]);
  });

  it("searches the address too", async () => {
    const w = word();
    await insertVenue(await createOwner(), { name: "By Address", address: `Üzeyir ${w}` });
    await expect(names({ q: `uzeyir ${w}` })).resolves.toEqual(["By Address"]);
  });

  it("treats %, _ and \\ as plain text", async () => {
    const owner = await createOwner();
    const w = word();
    for (const mark of ["%", "_", "\\", "x"]) await insertVenue(owner, { name: `a${mark}b ${w}` });
    for (const mark of ["%", "_", "\\"]) {
      await expect(names({ q: `a${mark}b ${w}` })).resolves.toEqual([`a${mark}b ${w}`]);
    }
  });

  it("filters by sport and city together, and still lists all of a venue's sports", async () => {
    const owner = await createOwner();
    const w = word();
    const both = await insertVenue(owner, {
      name: `Both ${w}`,
      sports: ["tennis", "football"],
      city: "ganja",
      price: { amount: 12, unit: "visit" },
    });
    await insertVenue(owner, { name: `Wrong city ${w}`, sports: ["tennis"], city: "baku" });
    await insertVenue(owner, { name: `Wrong sport ${w}`, sports: ["gym"], city: "ganja" });
    const { items } = await listVenues({ q: w, sport: "tennis", city: "ganja" });
    expect(items).toEqual([
      {
        id: both,
        name: `Both ${w}`,
        sports: ["football", "tennis"],
        city: { key: "ganja", name: "Ganja" },
        address: "12 Shore Street, Sabail",
        price: { amount: 12, unit: "visit" },
        photos: [],
        point: null,
      },
    ]);
  });

  it("is empty for an unknown city", async () => {
    await expect(listVenues({ city: "atlantis" })).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it("omits a removed venue", async () => {
    const owner = await createOwner();
    const w = word();
    await insertVenue(owner, { name: `Stays ${w}` });
    await remove(await insertVenue(owner, { name: `Goes ${w}` }));
    await expect(names({ q: w })).resolves.toEqual([`Stays ${w}`]);
  });
});
