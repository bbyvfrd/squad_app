// src/lib/booking/venue.integration.test.ts
// A game at a listed venue (venues spec §2 V9, V10).
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { cities, games, participations, profiles, venues } from "@/lib/db/schema";
import { createOwner, insertVenue } from "@/lib/venues/venues.fixtures";
import { createUser, gameInput, hoursFromNow } from "./booking.fixtures";
import { BookingError } from "./errors";
import { cancelGame, createGame } from "./games";
import { getGameDetail, getStartingCity, listMyGames, listOpenGames } from "./reads";

afterAll(async () => {
  await client.end();
});

const atVenue = (venueId: string, over: Parameters<typeof gameInput>[0] = {}) =>
  gameInput({ venueId, locationText: null, ...over });
const rename = (id: string, name: string) =>
  db.update(venues).set({ name }).where(eq(venues.id, id));
const remove = (id: string) =>
  db.update(venues).set({ deletedAt: new Date() }).where(eq(venues.id, id));

const cityId = async (key: string) =>
  (await db.select({ id: cities.id }).from(cities).where(eq(cities.key, key)))[0]!.id;
// Years away, so these don't push other tests' games off the first page.
const YEARS = 20 * 365 * 24;
const FAR = { startsAt: hoursFromNow(YEARS) };
const farGame = (over: Parameters<typeof gameInput>[0] = {}) => gameInput({ ...FAR, ...over });
const BAKU = { key: "baku", name: "Baku" };
const GANJA = { key: "ganja", name: "Ganja" };

async function codeOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof BookingError ? e.code : String(e);
  }
}

describe("a game at a venue", () => {
  it("a game keeps its place after the venue is removed", async () => {
    const venueId = await insertVenue(await createOwner());
    const org = await createUser("Venue Organizer");
    const { id } = await createGame(org, atVenue(venueId));

    const listed = await getGameDetail(org, id);
    expect(listed.venue).toEqual({
      id: venueId,
      name: "Sahil Park",
      address: "12 Shore Street, Sabail",
      city: { key: "baku", name: "Baku" },
    });
    expect(listed.locationText).toBe("Sahil Park, 12 Shore Street, Sabail");

    await rename(venueId, "Sahil Arena");
    const renamed = await getGameDetail(org, id);
    expect(renamed.venue?.name).toBe("Sahil Arena");
    expect(renamed.locationText).toBe("Sahil Arena, 12 Shore Street, Sabail");
    const [mine] = await listMyGames(org, { role: "hosting", when: "upcoming" });
    expect(mine?.locationText).toBe("Sahil Arena, 12 Shore Street, Sabail");

    await remove(venueId);
    const gone = await getGameDetail(org, id);
    expect(gone.venue).toBeNull();
    expect(gone.locationText).toBe("Sahil Park, 12 Shore Street, Sabail");
  });

  it("stores the venue and its city on the row", async () => {
    const venueId = await insertVenue(await createOwner(), { city: "ganja" });
    const { id } = await createGame(await createUser("City Organizer"), atVenue(venueId));
    const [row] = await db
      .select({ venueId: games.venueId, city: cities.key })
      .from(games)
      .innerJoin(cities, eq(cities.id, games.cityId))
      .where(eq(games.id, id));
    expect(row).toEqual({ venueId, city: "ganja" });
  });

  it("leaves a typed place as it was, with no venue", async () => {
    const org = await createUser("Typed Organizer");
    const { id } = await createGame(org, gameInput({ locationText: "School yard" }));
    await expect(getGameDetail(org, id)).resolves.toMatchObject({
      venue: null,
      locationText: "School yard",
    });
  });

  it("refuses a venue that is unknown or removed, and leaves nothing behind", async () => {
    const removed = await insertVenue(await createOwner());
    await remove(removed);
    const org = await createUser("Late Organizer");

    expect(await codeOf(createGame(org, atVenue(removed)))).toBe("VENUE_GONE");
    expect(await codeOf(createGame(org, atVenue(newId())))).toBe("VENUE_GONE");

    expect(await db.select().from(games).where(eq(games.organizerId, org))).toEqual([]);
    expect(await db.select().from(participations).where(eq(participations.playerId, org))).toEqual(
      [],
    );
  });

  it("a retry after the venue was removed returns the first game", async () => {
    const venueId = await insertVenue(await createOwner());
    const org = await createUser("Retry Organizer");
    const key = newId();
    await createGame(org, atVenue(venueId), key);
    await remove(venueId);
    await expect(createGame(org, atVenue(venueId), key)).resolves.toEqual({
      id: key,
      existing: true,
    });
  });
});

describe("the city of a game", () => {
  it("is the one given with a typed place, in every read", async () => {
    const org = await createUser("City Typist");
    const { id } = await createGame(org, farGame({ locationText: "School yard", city: "ganja" }));
    await expect(getGameDetail(org, id)).resolves.toMatchObject({
      venue: null,
      locationText: "School yard",
      city: GANJA,
    });
    const [mine] = await listMyGames(org, { role: "hosting", when: "upcoming" });
    expect(mine?.city).toEqual(GANJA);
  });

  it("is null without one", async () => {
    const org = await createUser("No City");
    const { id } = await createGame(org, farGame());
    expect((await getGameDetail(org, id)).city).toBeNull();
  });

  it("is a listed venue's current one, then the saved one once the listing is removed", async () => {
    const venueId = await insertVenue(await createOwner(), { city: "ganja" });
    const org = await createUser("Moved Organizer");
    const { id } = await createGame(org, atVenue(venueId, FAR));
    await db
      .update(venues)
      .set({ cityId: await cityId("baku") })
      .where(eq(venues.id, venueId));
    const listed = await getGameDetail(org, id);
    expect(listed.city).toEqual(BAKU);
    expect(listed.venue?.city).toEqual(BAKU);

    await remove(venueId);
    const gone = await getGameDetail(org, id);
    expect(gone.venue).toBeNull();
    expect(gone.city).toEqual(GANJA);
  });

  it("must exist, and a refusal leaves nothing behind", async () => {
    const org = await createUser("Atlantis Organizer");
    expect(await codeOf(createGame(org, farGame({ city: "atlantis" })))).toBe("INVALID_INPUT");
    expect(await db.select().from(games).where(eq(games.organizerId, org))).toEqual([]);
  });

  it("does not change on a retry, whatever the retry says", async () => {
    const org = await createUser("City Retry");
    const key = newId();
    await createGame(org, farGame({ city: "ganja" }), key);
    for (const city of ["baku", "atlantis", null]) {
      await expect(createGame(org, farGame({ city }), key)).resolves.toEqual({
        id: key,
        existing: true,
      });
    }
    expect((await getGameDetail(org, key)).city).toEqual(GANJA);
  });
});

describe("getStartingCity", () => {
  it("is nothing for a player without a city or a game that had one", async () => {
    const org = await createUser("New Organizer");
    expect(await getStartingCity(org)).toBeNull();
    await createGame(org, farGame());
    expect(await getStartingCity(org)).toBeNull();
  });

  it("is the city of the last created game that had one", async () => {
    const org = await createUser("Busy Organizer");
    const at = (city: string | null, hours: number) =>
      createGame(org, farGame({ city, startsAt: hoursFromNow(YEARS + hours) }));
    await at("baku", 90); // starts last, but was not made last
    await at("ganja", 50);
    await at(null, 60);
    expect(await getStartingCity(org)).toEqual(GANJA);

    const venueId = await insertVenue(await createOwner(), { city: "baku" });
    await createGame(org, atVenue(venueId, FAR));
    expect(await getStartingCity(org)).toEqual(BAKU);

    await createGame(await createUser("Someone Else"), farGame({ city: "ganja" }));
    expect(await getStartingCity(org)).toEqual(BAKU);
  });

  it("is the profile's city before any game's", async () => {
    const org = await createUser("Settled Organizer");
    await createGame(org, farGame({ city: "ganja" }));
    await db
      .update(profiles)
      .set({ cityId: await cityId("baku") })
      .where(eq(profiles.id, org));
    expect(await getStartingCity(org)).toEqual(BAKU);
  });
});

describe("listOpenGames at a venue", () => {
  it("returns only that venue's open, future games, a page at a time", async () => {
    const owner = await createOwner();
    const venueId = await insertVenue(owner);
    const org = await createUser("List Organizer");
    const at = async (hours: number) =>
      (await createGame(org, atVenue(venueId, { startsAt: hoursFromNow(hours) }))).id;
    const later = await at(72);
    const sooner = await at(48);
    await cancelGame(org, await at(60));
    // already started: created as of a time before its start
    await createGame(
      org,
      atVenue(venueId, { startsAt: hoursFromNow(-1) }),
      undefined,
      new Date(Date.now() - 2 * 3_600_000),
    );
    await createGame(org, atVenue(await insertVenue(owner)));
    await createGame(org, gameInput());

    const first = await listOpenGames(org, { venue: venueId, limit: 1 });
    expect(first.items.map((g) => g.id)).toEqual([sooner]);
    const second = await listOpenGames(org, {
      venue: venueId,
      limit: 1,
      cursor: first.nextCursor!,
    });
    expect(second.items.map((g) => g.id)).toEqual([later]);
    expect(second.nextCursor).toBeNull();
  });
});
