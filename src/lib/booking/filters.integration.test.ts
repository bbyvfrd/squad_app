// src/lib/booking/filters.integration.test.ts
// What narrows the open games, in the list and in its counts (discovery spec, "Reading
// games").
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { cities, venues } from "@/lib/db/schema";
import { createOwner, insertVenue } from "@/lib/venues/venues.fixtures";
import { createUser, gameInput } from "./booking.fixtures";
import { cancelGame, createGame } from "./games";
import { countOpenGames, listOpenGames } from "./reads";
import type { CreateGameInput, GameFilters } from "./schemas";

afterAll(async () => {
  await client.end();
});

// The database is shared and keeps its rows, so each test lives in its own two weeks,
// decades away, and counts without a day are kept to its own venue.
const DAY_MS = 24 * 3_600_000;
const farDay = () => {
  const start = Date.parse("2030-01-01") + Math.floor(Math.random() * 20_000) * DAY_MS;
  return (offset: number) => new Date(start + offset * DAY_MS).toISOString().slice(0, 10);
};
const baku = (day: string, time: string) => new Date(`${day}T${time}:00+04:00`);

async function setUp() {
  const org = await createUser("Filter Organizer");
  const day = farDay();
  const now = baku(day(0), "10:00");
  const game = async (startsAt: Date, over: Partial<CreateGameInput> = {}) =>
    (
      await createGame(
        org,
        gameInput({ startsAt: startsAt.toISOString(), locationText: null, ...over }),
        undefined,
        now,
      )
    ).id;
  const list = async (q: GameFilters) => (await listOpenGames(org, q, now)).items.map((g) => g.id);
  const counts = (q: GameFilters) => countOpenGames(q, now);
  return { org, day, now, game, list, counts };
}

const moveTo = async (venueId: string, city: string) => {
  const [row] = await db.select({ id: cities.id }).from(cities).where(eq(cities.key, city));
  await db.update(venues).set({ cityId: row!.id }).where(eq(venues.id, venueId));
};

describe("open games by day", () => {
  it("goes by the date in Baku, whatever the date is in UTC", async () => {
    const { day, game, list } = await setUp();
    const before = await game(baku(day(2), "23:59"));
    const midnight = await game(baku(day(3), "00:00"));
    const early = await game(baku(day(3), "00:30")); // still day 2 in UTC
    const late = await game(baku(day(3), "23:59"));
    const after = await game(baku(day(4), "00:00"));

    expect(await list({ day: day(2) })).toEqual([before]);
    expect(await list({ day: day(3) })).toEqual([midnight, early, late]);
    expect(await list({ day: day(4) })).toEqual([after]);
  });

  it("leaves out what has started today", async () => {
    const { day, now, game, list } = await setUp();
    const next = await game(new Date(now.getTime() + 60_000));
    expect(await list({ day: day(0) })).toEqual([next]);
    expect(await list({ day: day(-1) })).toEqual([]);
  });
});

describe("open games by city", () => {
  it("follows the venue's current city, then the saved one once the listing is removed", async () => {
    const { day, game, list } = await setUp();
    const venueId = await insertVenue(await createOwner(), { city: "ganja" });
    const id = await game(baku(day(1), "19:00"), { venueId });
    const inCity = (city: string) => list({ city, day: day(1) });

    expect(await inCity("ganja")).toEqual([id]);
    expect(await inCity("baku")).toEqual([]);

    await moveTo(venueId, "baku");
    expect(await inCity("baku")).toEqual([id]);
    expect(await inCity("ganja")).toEqual([]);

    await db.update(venues).set({ deletedAt: new Date() }).where(eq(venues.id, venueId));
    expect(await inCity("ganja")).toEqual([id]);
    expect(await inCity("baku")).toEqual([]);
  });

  it("finds a game without a city only under all cities", async () => {
    const { day, game, list } = await setUp();
    const id = await game(baku(day(1), "19:00"), { locationText: "School yard" });
    expect(await list({ day: day(1) })).toEqual([id]);
    expect(await list({ day: day(1), city: "baku" })).toEqual([]);
    expect(await list({ day: day(1), city: "atlantis" })).toEqual([]);
  });
});

describe("open games by search text", () => {
  // Every row here has its own word, so rows of other runs stay out.
  const word = () => `w${crypto.randomUUID().slice(0, 8)}`;

  it("finds a title or a typed place, typed without marks and in any case", async () => {
    const { day, game, list } = await setUp();
    const w = word();
    const titled = await game(baku(day(1), "18:00"), { title: `Gənclik ${w} oyunu` });
    const placed = await game(baku(day(1), "19:00"), { locationText: `GƏNCLİK ${w} parkı` });
    await game(baku(day(1), "20:00"), { title: `Other ${w}` });

    expect(await list({ q: `genclik ${w}` })).toEqual([titled, placed]);
    expect(await list({ q: `GƏNCLİK ${w.toUpperCase()}` })).toEqual([titled, placed]);
    expect(await list({ q: `${w} parki` })).toEqual([placed]);
  });

  it("finds a letter stored as a base and a mark", async () => {
    const { day, game, list } = await setUp();
    const w = word();
    const id = await game(baku(day(1), "18:00"), { title: `${w} go\u0308y go\u0308l` });
    expect(await list({ q: `${w} g\u00f6y gol` })).toEqual([id]);
  });

  it("goes by a listed venue's current name and address, then by the saved ones once it is removed", async () => {
    const { day, game, list } = await setUp();
    const [oldName, oldStreet, newName, newStreet] = [word(), word(), word(), word()];
    const venueId = await insertVenue(await createOwner(), {
      name: `${oldName} Park`,
      address: `1 ${oldStreet} Street`,
    });
    const id = await game(baku(day(1), "19:00"), { venueId });
    expect(await list({ q: oldName })).toEqual([id]);
    expect(await list({ q: oldStreet })).toEqual([id]);

    await db
      .update(venues)
      .set({ name: `${newName} Arena`, address: `2 ${newStreet} Street` })
      .where(eq(venues.id, venueId));
    expect(await list({ q: newName })).toEqual([id]);
    expect(await list({ q: newStreet })).toEqual([id]);
    expect(await list({ q: oldName })).toEqual([]);
    expect(await list({ q: oldStreet })).toEqual([]);

    await db.update(venues).set({ deletedAt: new Date() }).where(eq(venues.id, venueId));
    expect(await list({ q: newName })).toEqual([]);
    expect(await list({ q: oldName })).toEqual([id]);
  });

  it("takes wildcards as plain characters", async () => {
    const { day, game, list } = await setUp();
    const w = word();
    const id = await game(baku(day(1), "18:00"), { title: `${w} 100%_sure` });
    expect(await list({ q: `${w} 100%_` })).toEqual([id]);
    expect(await list({ q: `${w}%sure` })).toEqual([]);
  });

  it("leaves out games that started or were cancelled, and never finds the organizer", async () => {
    const w = word();
    const org = await createUser(`Person ${w}`);
    const day = farDay();
    const now = baku(day(1), "12:00");
    const at = async (time: string) =>
      (
        await createGame(
          org,
          gameInput({ title: `Game ${w}`, startsAt: baku(day(1), time).toISOString() }),
          undefined,
          baku(day(0), "12:00"),
        )
      ).id;
    await at("11:00");
    await cancelGame(org, await at("13:00"));
    const next = await at("14:00");
    const list = async (q: string) => (await listOpenGames(org, { q }, now)).items.map((g) => g.id);
    expect(await list(w)).toEqual([next]);
    expect(await list(`Person ${w}`)).toEqual([]);
  });

  it("works with the other filters and a limit, and pages and counts the same games", async () => {
    const { org, day, now, game, list, counts } = await setUp();
    const w = word();
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) {
      ids.push(await game(baku(day(1 + (i % 2)), `1${i % 10}:0${i % 7}`), { title: `${w} ${i}` }));
    }
    const padel = await game(baku(day(3), "10:00"), { title: `${w} padel`, sport: "padel" });
    expect(await list({ q: w, sport: "padel" })).toEqual([padel]);
    expect((await counts({ q: w, sport: "padel" })).total).toBe(1);
    expect((await counts({ q: w })).total).toBe(13);
    expect((await counts({ q: w, day: day(1) })).total).toBe(6);

    const found: string[] = [];
    let cursor: string | undefined;
    const sizes: number[] = [];
    do {
      const page = await listOpenGames(org, { q: w, limit: 5, cursor }, now);
      found.push(...page.items.map((g) => g.id));
      sizes.push(page.items.length);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(sizes).toEqual([5, 5, 3]);
    expect(new Set(found)).toEqual(new Set([...ids, padel]));
    expect(found).toEqual(await list({ q: w }));
  });
});

describe("open games at a typed place", () => {
  it("are found under the city they were given, and counted there", async () => {
    const { day, game, list, counts } = await setUp();
    const at = baku(day(1), "19:00");
    const inGanja = await game(at, { locationText: "School yard", city: "ganja" });
    await game(at, { locationText: "School yard" });
    const q = (city?: string) => ({ city, day: day(1) });
    expect(await list(q("ganja"))).toEqual([inGanja]);
    expect(await list(q("baku"))).toEqual([]);
    expect(await list(q())).toHaveLength(2);
    expect((await counts(q("ganja"))).total).toBe(1);
  });
});

describe("countOpenGames", () => {
  it("gives a total, and a number for each of the 14 days whatever day is chosen", async () => {
    const { org, day, game, list, counts } = await setUp();
    const venueId = await insertVenue(await createOwner());
    const at = (offset: number, time: string, over: Partial<CreateGameInput> = {}) =>
      game(baku(day(offset), time), { venueId, ...over });
    await at(0, "20:00");
    await at(3, "00:30");
    await at(3, "21:00", { sport: "padel" });
    await at(13, "23:59"); // the last day of the slider
    await at(14, "00:00"); // and the day after it
    await cancelGame(org, await at(5, "19:00"));

    const all = await counts({ venue: venueId });
    expect(all.total).toBe(5);
    expect(await list({ venue: venueId })).toHaveLength(5);
    expect(all.days).toHaveLength(14);
    expect(all.days[0]).toEqual({ date: day(0), count: 1 });
    expect(all.days.map((d) => d.count)).toEqual([1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);

    const chosen = await counts({ venue: venueId, day: day(3) });
    expect(chosen.total).toBe(2);
    expect(chosen.days).toEqual(all.days);
    // a day the slider doesn't hold can still be asked for
    expect((await counts({ venue: venueId, day: day(14) })).total).toBe(1);
    expect((await counts({ venue: venueId, day: day(-1) })).total).toBe(0);

    const padel = await counts({ venue: venueId, sport: "padel" });
    expect(padel.total).toBe(1);
    expect(padel.days.filter((d) => d.count > 0)).toEqual([{ date: day(3), count: 1 }]);
    expect((await counts({ venue: venueId, sport: "padel", day: day(0) })).total).toBe(0);
  });

  it("counts the games the list shows for every mix of filters", async () => {
    const { day, game, list, counts } = await setUp();
    const owner = await createOwner();
    const inBaku = await insertVenue(owner, { city: "baku" });
    const inGanja = await insertVenue(owner, { city: "ganja" });
    for (const venueId of [inBaku, inGanja]) {
      for (const sport of ["running", "swimming"] as const) {
        await game(baku(day(2), "08:00"), { venueId, sport });
        await game(baku(day(6), "08:00"), { venueId, sport });
      }
    }
    for (const venue of [inBaku, inGanja])
      for (const city of [undefined, "baku", "ganja"])
        for (const sport of [undefined, "running", "tennis"] as const)
          for (const chosen of [undefined, day(2), day(3)]) {
            const q = { venue, city, sport, day: chosen };
            const mine = await list(q);
            expect((await counts(q)).total, JSON.stringify(q)).toBe(mine.length);
          }
    expect(await list({ venue: inBaku, city: "baku", sport: "running", day: day(2) })).toHaveLength(
      1,
    );
  });
});
