// src/lib/booking/filters.integration.test.ts
// What narrows the open games, in the list and in its counts (discovery spec, "Reading
// games").
import { afterAll, describe, expect, it, vi } from "vitest";
import { and, eq, gte, lt } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { cities, games, venues } from "@/lib/db/schema";
import { createOwner, insertVenue } from "@/lib/venues/venues.fixtures";
import { createUser, gameInput } from "./booking.fixtures";
import { cancelGame, createGame } from "./games";
import { actOnParticipation, requestSpot } from "./participations";
import { countOpenGames, listOpenGames } from "./reads";
import type { CreateGameInput, GameFilters } from "./schemas";

afterAll(async () => {
  await client.end();
});

// The database is shared, so each test lives in its own two weeks, a century away and free of
// games, whoever left them. A count without a day is kept to a venue of its own, or a word.
const DAY_MS = 24 * 3_600_000;
const freeDays = async () => {
  for (;;) {
    const start = Date.parse("2100-01-01") + Math.floor(Math.random() * 20_000) * DAY_MS;
    const from = new Date(start - 2 * DAY_MS);
    const to = new Date(start + 16 * DAY_MS);
    const taken = await db.$count(games, and(gte(games.startsAt, from), lt(games.startsAt, to)));
    if (taken > 0) continue;
    return (offset: number) => new Date(start + offset * DAY_MS).toISOString().slice(0, 10);
  }
};
const baku = (day: string, time: string) => new Date(`${day}T${time}:00+04:00`);

async function setUp() {
  const org = await createUser("Filter Organizer");
  const day = await freeDays();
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
  const counts = (q: GameFilters) => countOpenGames(org, q, now);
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
    const day = await freeDays();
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

describe("open games by time of day", () => {
  it("goes by the start time in Baku, with the edge in the later part", async () => {
    const { day, game, list } = await setUp();
    const at: Record<string, string> = {};
    for (const time of [
      "00:30", // still the day before in UTC
      "05:59",
      "06:00",
      "11:59",
      "12:00",
      "16:59",
      "17:00",
      "20:59",
      "21:00",
    ]) {
      at[await game(baku(day(3), time))] = time;
    }
    const nextNight = await game(baku(day(4), "00:30"));
    const times = async (time: GameFilters["time"]) =>
      (await list({ day: day(3), time })).map((id) => at[id]);

    expect(await times(["morning"])).toEqual(["06:00", "11:59"]);
    expect(await times(["afternoon"])).toEqual(["12:00", "16:59"]);
    expect(await times(["evening"])).toEqual(["17:00", "20:59"]);
    // both ends of the same date, not the night that follows it
    expect(await times(["night"])).toEqual(["00:30", "05:59", "21:00"]);
    expect(await times(["morning", "evening"])).toEqual(["06:00", "11:59", "17:00", "20:59"]);
    expect(await list({ day: day(4), time: ["night"] })).toEqual([nextNight]);
  });
});

describe("open games by level", () => {
  it("shows the chosen levels and the games for all levels", async () => {
    const { day, game, list } = await setUp();
    const at = (hour: string, skillLevel: CreateGameInput["skillLevel"]) =>
      game(baku(day(1), `${hour}:00`), { skillLevel });
    const all = await at("10", null);
    const beginner = await at("11", "beginner");
    const amateur = await at("12", "amateur");
    const advanced = await at("13", "advanced");
    const levels = (...level: NonNullable<GameFilters["level"]>) => list({ day: day(1), level });

    expect(await list({ day: day(1) })).toEqual([all, beginner, amateur, advanced]);
    expect(await levels("amateur")).toEqual([all, amateur]);
    expect(await levels("beginner", "advanced")).toEqual([all, beginner, advanced]);
    expect(await levels("professional")).toEqual([all]);
  });
});

describe("open games with spots left", () => {
  // A game two players fill, the organizer being one.
  async function forTwo(over: Partial<CreateGameInput> = {}) {
    const all = await setUp();
    const make = (offset: number, time: string) =>
      all.game(baku(all.day(offset), time), { capacity: 2, ...over });
    const ask = async (gameId: string) =>
      (await requestSpot(await createUser("Filter Player"), gameId, all.now)).id;
    const fill = async (gameId: string) => {
      const id = await ask(gameId);
      await actOnParticipation(all.org, id, "approve", all.now);
      return id;
    };
    return { ...all, make, ask, fill };
  }

  it("counts confirmed players only, and follows a game as it fills up and opens again", async () => {
    const { org, day, now, list, counts, make, ask, fill } = await forTwo();
    const quiet = await make(1, "10:00");
    const asked = await make(1, "11:00");
    await ask(asked); // a request takes no spot
    const filling = await make(1, "12:00");
    const q = { day: day(1), spots: true } as const;
    expect(await list(q)).toEqual([quiet, asked, filling]);

    const taken = await fill(filling);
    expect(await list(q)).toEqual([quiet, asked]);
    expect((await counts(q)).total).toBe(2);
    expect(await list({ day: day(1) })).toEqual([quiet, asked, filling]);

    await actOnParticipation(org, taken, "remove", now);
    expect(await list(q)).toEqual([quiet, asked, filling]);
  });

  it("gives full pages, with the full games left out before the page is cut", async () => {
    const { org, day, now, make, fill } = await forTwo();
    const open: string[] = [];
    for (const hour of [10, 12, 14, 16]) {
      await fill(await make(1, `${hour}:00`));
      open.push(await make(1, `${hour + 1}:00`));
    }
    const page = (cursor?: string) =>
      listOpenGames(org, { day: day(1), spots: true, limit: 2, cursor }, now);
    const first = await page();
    expect(first.items.map((g) => g.id)).toEqual(open.slice(0, 2));
    const second = await page(first.nextCursor!);
    expect(second.items.map((g) => g.id)).toEqual(open.slice(2));
    expect(second.nextCursor).toBeNull();
  });

  it("goes on from an open list without the games that started or filled up meanwhile", async () => {
    const { org, day, now, counts, make, fill } = await forTwo();
    const at: string[] = [];
    for (const hour of [11, 12, 13, 14, 15, 16]) at.push(await make(1, `${hour}:00`));
    const q = { day: day(1), spots: true } as const;
    const first = await listOpenGames(org, { ...q, limit: 2 }, now);
    expect(first.items.map((g) => g.id)).toEqual(at.slice(0, 2));

    await fill(at[3]);
    const later = baku(day(1), "13:00"); // the third game starts now
    const next = await listOpenGames(org, { ...q, limit: 2, cursor: first.nextCursor! }, later);
    expect(next.items.map((g) => g.id)).toEqual(at.slice(4));
    expect(next.nextCursor).toBeNull();
    expect((await counts(q)).total).toBe(5);
    expect((await countOpenGames(org, q, later)).total).toBe(2);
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

  it("fades the days by time, level and spots left too", async () => {
    const { org, day, now, game, counts } = await setUp();
    const venueId = await insertVenue(await createOwner());
    const at = (offset: number, time: string, over: Partial<CreateGameInput> = {}) =>
      game(baku(day(offset), time), { venueId, capacity: 2, ...over });
    const full = await at(1, "09:00", { skillLevel: "beginner" });
    const { id } = await requestSpot(await createUser("Filter Player"), full, now);
    await actOnParticipation(org, id, "approve", now);
    await at(2, "22:00", { skillLevel: "beginner" });
    await at(3, "09:00", { skillLevel: "advanced" });
    await at(4, "09:00");
    const on = async (q: GameFilters) => {
      const { total, days } = await counts({ venue: venueId, ...q });
      return { total, days: days.flatMap((d, i) => (d.count ? [i] : [])) };
    };

    expect(await on({})).toEqual({ total: 4, days: [1, 2, 3, 4] });
    expect(await on({ time: ["morning"] })).toEqual({ total: 3, days: [1, 3, 4] });
    expect(await on({ level: ["beginner"] })).toEqual({ total: 3, days: [1, 2, 4] });
    expect(await on({ spots: true })).toEqual({ total: 3, days: [2, 3, 4] });
    const together = { time: ["morning"], level: ["beginner"], spots: true } satisfies GameFilters;
    expect(await on(together)).toEqual({ total: 1, days: [4] });
    // the chosen day narrows the total, and the days stay as they were
    expect(await on({ ...together, day: day(3) })).toEqual({ total: 0, days: [4] });
  });

  it("counts the games the list shows for every mix of filters", async () => {
    const { org, day, now, game, list, counts } = await setUp();
    const owner = await createOwner();
    const player = await createUser("Filter Player");
    const inBaku = await insertVenue(owner, { city: "baku" });
    const inGanja = await insertVenue(owner, { city: "ganja" });
    for (const venueId of [inBaku, inGanja]) {
      for (const sport of ["running", "swimming"] as const) {
        const over = { venueId, sport, capacity: 2 };
        await game(baku(day(2), "08:00"), over);
        await game(baku(day(2), "22:00"), { ...over, skillLevel: "beginner" });
        const full = await game(baku(day(6), "08:00"), { ...over, skillLevel: "amateur" });
        const { id } = await requestSpot(player, full, now);
        await actOnParticipation(org, id, "approve", now);
      }
    }
    const mixes: GameFilters[] = [];
    for (const city of [undefined, "baku", "ganja"])
      for (const sport of [undefined, "running", "tennis"] as const)
        for (const chosen of [undefined, day(2), day(3)])
          for (const time of [undefined, ["morning"], ["morning", "night"]] as const)
            for (const level of [undefined, ["amateur"]] as const)
              for (const spots of [undefined, true] as const)
                mixes.push({
                  venue: inBaku,
                  city,
                  sport,
                  day: chosen,
                  time: time && [...time],
                  level: level && [...level],
                  spots,
                });
    await Promise.all(
      mixes.map(async (q) => {
        const [{ total }, shown] = await Promise.all([counts(q), list(q)]);
        expect(total, JSON.stringify(q)).toBe(shown.length);
      }),
    );
    const all = { venue: inBaku, city: "baku", sport: "running" } as const;
    expect(await list(all)).toHaveLength(3);
    expect(await list({ ...all, level: ["amateur"] })).toHaveLength(2);
    const every: GameFilters = {
      ...all,
      day: day(2),
      time: ["morning"],
      level: ["amateur"],
      spots: true,
    };
    expect(await list(every)).toHaveLength(1);
  });
});
