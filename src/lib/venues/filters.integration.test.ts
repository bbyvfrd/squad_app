// src/lib/venues/filters.integration.test.ts
// What narrows and orders the venues, in the list and in its count (discovery spec,
// "Reading venues").
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { venues } from "@/lib/db/schema";
import { listVenues } from "./reads";
import type { VenueInput } from "./schemas";
import type { PriceUnit } from "./types";
import { createOwner, insertVenue } from "./venues.fixtures";

afterAll(async () => {
  await client.end();
});

type Query = Omit<Parameters<typeof listVenues>[0], "q">;

// The database is shared, so a test's venues carry its own word, and it searches for it.
// Hex, so folding leaves it alone.
async function setUp() {
  const word = newId().replaceAll("-", "").slice(-12);
  const owner = await createOwner();
  const venue = (name: string, over: Partial<VenueInput> = {}) =>
    insertVenue(owner, { name: `${name} ${word}`, ...over });
  const names = async (q: Query = {}) =>
    (await listVenues({ ...q, q: word })).items.map((v) => v.name.replace(` ${word}`, ""));
  return { word, venue, names };
}
const per = (unit: PriceUnit, amount: number) => ({ price: { unit, amount } });

describe("venues by lowest price", () => {
  // In the order they should come.
  const PRICED: [string, Partial<VenueInput>][] = [
    ["Zeytun", per("hour", 30)],
    ["Hilltop", per("hour", 40)],
    ["Xəzər", per("hour", 40)],
    ["Same", per("hour", 40)],
    ["Same", per("hour", 40)],
    ["Arena", per("hour", 200)],
    ["Pool", per("visit", 10)],
    ["Bath", per("visit", 40)],
    ["Gym", per("visit", 40)],
    ["Alley", {}],
    ["Track", {}],
  ];

  it("lists hourly prices, then per visit, then none, and equal prices A to Z", async () => {
    const { venue, names } = await setUp();
    for (const [name, over] of [...PRICED].reverse()) await venue(name, over);
    expect(await names({ sort: "price" })).toEqual([
      "Zeytun",
      "Hilltop",
      "Xəzər",
      "Same",
      "Same",
      "Arena",
      "Pool",
      "Bath",
      "Gym",
      "Alley",
      "Track",
    ]);
  });

  it.each([1, 2, 3, 4])("shows every venue once, %i to a page", async (limit) => {
    const { word, venue } = await setUp();
    for (const [name, over] of PRICED) await venue(name, over);
    for (const sort of ["price", "name"] as const) {
      const whole = await listVenues({ q: word, sort });
      expect(whole.items).toHaveLength(PRICED.length);
      expect(whole.nextCursor).toBeNull();
      const seen: string[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 20; page++) {
        const { items, nextCursor } = await listVenues({ q: word, sort, limit, cursor });
        seen.push(...items.map((v) => v.id));
        if (!nextCursor) break;
        expect(items).toHaveLength(limit);
        cursor = nextCursor;
      }
      expect(seen).toEqual(whole.items.map((v) => v.id));
    }
  });

  it("refuses the cursor of the other order", async () => {
    const { word, venue } = await setUp();
    for (const name of ["One", "Two"]) await venue(name, per("hour", 40));
    const cursorOf = async (sort: "name" | "price") =>
      (await listVenues({ q: word, sort, limit: 1 })).nextCursor!;
    const refused = { code: "INVALID_INPUT", status: 400 };
    await expect(
      listVenues({ sort: "price", cursor: await cursorOf("name") }),
    ).rejects.toMatchObject(refused);
    const priced = await cursorOf("price");
    await expect(listVenues({ sort: "name", cursor: priced })).rejects.toMatchObject(refused);
    await expect(listVenues({ cursor: priced })).rejects.toMatchObject(refused);
  });
});
