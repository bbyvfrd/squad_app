// src/lib/venues/filters.integration.test.ts
// What narrows and orders the venues, in the list and in its count (discovery spec,
// "Reading venues").
import { afterAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { createUser, gameInput } from "@/lib/booking/booking.fixtures";
import { cancelGame, createGame } from "@/lib/booking/games";
import { actOnParticipation, requestSpot } from "@/lib/booking/participations";
import type { CreateGameInput } from "@/lib/booking/schemas";
import { client } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { countVenues, listVenues } from "./reads";
import type { VenueFilters, VenueInput } from "./schemas";
import type { PriceUnit } from "./types";
import { createOwner, insertVenue } from "./venues.fixtures";

afterAll(async () => {
  await client.end();
});

// The database is shared, so a test's venues carry its own word, and it searches for it.
// Hex, so folding leaves it alone.
async function setUp() {
  const word = newId().replaceAll("-", "").slice(-12);
  const owner = await createOwner();
  const venue = (name: string, over: Partial<VenueInput> = {}) =>
    insertVenue(owner, { name: `${name} ${word}`, ...over });
  // The names the filters leave, once the count agrees with the list.
  const left = async (q: VenueFilters, now?: Date) => {
    const { items } = await listVenues({ ...q, q: word }, now);
    expect(await countVenues({ ...q, q: word }, now)).toBe(items.length);
    return items.map((v) => v.name.replace(` ${word}`, ""));
  };
  return { word, venue, left };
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
    const { word, venue } = await setUp();
    for (const [name, over] of [...PRICED].reverse()) await venue(name, over);
    const { items } = await listVenues({ q: word, sort: "price" });
    expect(items.map((v) => v.name.replace(` ${word}`, ""))).toEqual([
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

describe("venues by price", () => {
  it("compares one unit only, up to the price and including it", async () => {
    const { venue, left } = await setUp();
    await venue("Hour 40", per("hour", 40));
    await venue("Hour 41", per("hour", 41));
    await venue("Hour 200", per("hour", 200));
    await venue("Visit 12", per("visit", 12));
    await venue("Visit 45", per("visit", 45));
    await venue("Without");
    expect(await left({ unit: "hour", maxPrice: 40 })).toEqual(["Hour 40"]);
    expect(await left({ unit: "visit", maxPrice: 40 })).toEqual(["Visit 12"]);
    // at any price: still only those with that kind of price
    expect(await left({ unit: "hour" })).toEqual(["Hour 200", "Hour 40", "Hour 41"]);
    expect(await left({ unit: "visit" })).toEqual(["Visit 12", "Visit 45"]);
    expect(await left({})).toHaveLength(6);
  });

  it("combines with the city and the sport, and pages by price within them", async () => {
    const { word, venue, left } = await setUp();
    const tennis = { sports: ["tennis" as const], city: "ganja" };
    await venue("A", { ...tennis, ...per("hour", 50) });
    await venue("B", { ...tennis, ...per("hour", 20) });
    await venue("C", { ...tennis, ...per("hour", 90) });
    await venue("Elsewhere", { ...tennis, city: "baku", ...per("hour", 20) });
    await venue("No tennis", { city: "ganja", ...per("hour", 20) });
    const q = { sport: "tennis", city: "ganja", unit: "hour", maxPrice: 60 } as const;
    expect(await left(q)).toEqual(["A", "B"]);
    const first = await listVenues({ ...q, q: word, sort: "price", limit: 1 });
    const next = await listVenues({
      ...q,
      q: word,
      sort: "price",
      limit: 1,
      cursor: first.nextCursor!,
    });
    expect([...first.items, ...next.items].map((v) => v.name)).toEqual([`B ${word}`, `A ${word}`]);
    expect(next.nextCursor).toBeNull();
  });
});

describe("venues with upcoming games", () => {
  const NOW = new Date("2095-03-04T10:00:00Z"); // later than every other test's games
  const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString();

  it("needs an open game that hasn't started, in the chosen sport. A full one counts", async () => {
    const { venue, left } = await setUp();
    const organizer = await createUser("Venue Filter Organizer");
    const both = { sports: ["football" as const, "tennis" as const] };
    const before = new Date(NOW.getTime() - 24 * 3_600_000);
    const play = async (venueId: string | null, over: Partial<CreateGameInput> = {}) =>
      createGame(
        organizer,
        gameInput({ venueId, locationText: null, startsAt: at(60), ...over }),
        undefined,
        before,
      );
    await venue("Quiet", both);
    await play(null); // nowhere: matches no venue, and hides none
    const football = await venue("Football", both);
    await play(football);
    await play(football, { startsAt: at(120) }); // two games, one venue
    const tennis = await venue("Tennis", both);
    await play(tennis, { sport: "tennis" });
    await play(await venue("Started", both), { startsAt: at(0) });
    const full = await play(await venue("Full", both), { startsAt: at(1), capacity: 2 });
    const spot = await requestSpot(await createUser("Venue Filter Player"), full.id, before);
    await actOnParticipation(organizer, spot.id, "approve", before);
    const { id } = await play(await venue("Cancelled", both));
    await cancelGame(organizer, id, NOW);

    const games = true as const;
    expect(await left({ games }, NOW)).toEqual(["Football", "Full", "Tennis"]);
    expect(await left({ games, sport: "football" }, NOW)).toEqual(["Football", "Full"]);
    expect(await left({ games, sport: "tennis" }, NOW)).toEqual(["Tennis"]);
    expect(await left({ sport: "tennis" }, NOW)).toHaveLength(6);
  });
});
