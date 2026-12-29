// src/lib/places/places.integration.test.ts
// What venues and games keep of a place on Google Maps, and for how long (place search spec, P3).
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/limits", () => ({ takeAttempt: vi.fn() }));
vi.mock("./places", () => ({ hasPlaceSearch: vi.fn() }));
vi.mock("./google", () => ({ details: vi.fn() }));

import { AuthError } from "@/lib/auth/errors";
import { takeAttempt } from "@/lib/auth/limits";
import { createUser, gameInput } from "@/lib/booking/booking.fixtures";
import { createGame, updateGame } from "@/lib/booking/games";
import { getGameDetail } from "@/lib/booking/reads";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { games, venues } from "@/lib/db/schema";
import type { Point } from "@/lib/map/point";
import { getVenue } from "@/lib/venues/reads";
import { createOwner, venueInput } from "@/lib/venues/venues.fixtures";
import { createVenue, removeVenue, updateVenue } from "@/lib/venues/writes";
import { PlaceError } from "./errors";
import { details } from "./google";
import { hasPlaceSearch } from "./places";
import { renewSpots } from "./renew";

afterAll(async () => {
  await client.end();
});

const SPOT: Point = { lat: 40.4093, lng: 49.8671 };
const MOVED: Point = { lat: 40.4101, lng: 49.8702 };
const NOBODYS = { point: null, googlePlace: null };
const google = (point = SPOT) => ({ point, googlePlace: { id: `g-${newId()}`, ownSpot: false } });
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

// The spot as it is stored: `at` is when Google gave it.
const stored = async (of: typeof games | typeof venues, id: string) => {
  const [row] = await db
    .select({ lat: of.lat, lng: of.lng, place: of.googlePlaceId, at: of.googleSpotAt })
    .from(of)
    .where(eq(of.id, id));
  return row;
};
const makeOlder = (of: typeof games | typeof venues, id: string, days: number) =>
  db
    .update(of)
    .set({ googleSpotAt: daysAgo(days) })
    .where(eq(of.id, id));
async function newGame(place: Partial<Parameters<typeof gameInput>[0]> = {}) {
  const organizer = await createUser("Place Organizer");
  const { id } = await createGame(organizer, gameInput(place));
  return { organizer, id };
}

describe("a place picked on Google Maps", () => {
  it("is kept with a game, and marked with the day of its spot", async () => {
    const place = google();
    const { organizer, id } = await newGame(place);
    expect(await getGameDetail(organizer, id)).toMatchObject(place);
    const { at } = await stored(games, id);
    expect(Date.now() - at!.getTime()).toBeLessThan(60_000);
  });
  it("has no such day once a person moved the pin, or set it alone", async () => {
    const own = { point: MOVED, googlePlace: { id: "g-own", ownSpot: true } };
    const { organizer, id } = await newGame(own);
    expect(await getGameDetail(organizer, id)).toMatchObject(own);
    expect((await stored(games, id)).at).toBeNull();
    await updateGame(organizer, id, {
      place: { locationText: "Yard", city: null, venueId: null, point: SPOT, googlePlace: null },
    });
    expect(await stored(games, id)).toMatchObject({ ...SPOT, place: null, at: null });
  });
  it("goes from a venue to its games, with its day", async () => {
    const owner = await createOwner();
    const place = google();
    const { id: venueId } = await createVenue(owner, venueInput(place));
    expect(await getVenue(venueId)).toMatchObject(place);
    await makeOlder(venues, venueId, 10);
    const { id } = await newGame({ venueId, locationText: null });
    // it isn't a newer spot because a game took it over
    expect(await stored(games, id)).toEqual(await stored(venues, venueId));
  });
  it("isn't newer when the same is saved again, but is with another spot", async () => {
    const owner = await createOwner();
    const place = google();
    const { id } = await createVenue(owner, venueInput(place));
    await makeOlder(venues, id, 20);
    const { at } = await stored(venues, id);
    await updateVenue(owner, id, venueInput({ ...place, name: "New name" }));
    expect((await stored(venues, id)).at).toEqual(at);
    await updateVenue(owner, id, venueInput(google(MOVED)));
    expect((await stored(venues, id)).at!.getTime()).toBeGreaterThan(at!.getTime());
    await updateVenue(owner, id, venueInput(NOBODYS));
    expect(await stored(venues, id)).toEqual({ lat: null, lng: null, place: null, at: null });
  });
});

describe("renewSpots", () => {
  const answers = new Map<string, { id: string; point: Point }>();
  beforeEach(() => {
    answers.clear();
    vi.resetAllMocks();
    vi.mocked(hasPlaceSearch).mockReturnValue(true);
    vi.mocked(details).mockImplementation(async (id) => {
      const place = answers.get(id);
      if (!place) throw new PlaceError("NOT_FOUND");
      return { ...place, address: "", parts: [] };
    });
  });
  const asked = () => vi.mocked(details).mock.calls.map(([id]) => id);

  it("asks once for a place that is getting old, and saves it wherever it is used", async () => {
    const owner = await createOwner();
    const place = google();
    const old = place.googlePlace.id;
    const { id: venueId } = await createVenue(owner, venueInput(place));
    await makeOlder(venues, venueId, 26);
    const { id: gameId } = await newGame({ venueId, locationText: null });
    const { id: fresh } = await newGame(google());
    const now = `g-${newId()}`; // Google can give a place another id
    answers.set(old, { id: now, point: MOVED });

    await renewSpots();
    expect(asked().filter((id) => id === old)).toHaveLength(1);
    for (const row of [await stored(venues, venueId), await stored(games, gameId)]) {
      expect(row).toMatchObject({ ...MOVED, place: now });
      expect(Date.now() - row.at!.getTime()).toBeLessThan(60_000);
    }
    expect(await stored(games, fresh)).toMatchObject(SPOT);
  });
  it("leaves a spot that a person set alone, however old", async () => {
    const own = { point: MOVED, googlePlace: { id: `g-${newId()}`, ownSpot: true } };
    const { id } = await newGame(own);
    await renewSpots(new Date(Date.now() + 400 * 86_400_000));
    expect(asked()).not.toContain(own.googlePlace.id);
    expect(await stored(games, id)).toMatchObject({ ...MOVED, place: own.googlePlace.id });
  });
  it("drops the spot with a place that Google has no more", async () => {
    const { id } = await newGame(google());
    await makeOlder(games, id, 26);
    await renewSpots();
    expect(await stored(games, id)).toEqual({ lat: null, lng: null, place: null, at: null });
  });
  it.each([
    [
      "Google doesn't answer",
      () => vi.mocked(details).mockRejectedValue(new PlaceError("PLACES_OFF")),
    ],
    [
      "it was asked enough",
      () => vi.mocked(takeAttempt).mockRejectedValue(new AuthError("RATE_LIMITED", 429)),
    ],
    ["there is no key", () => vi.mocked(hasPlaceSearch).mockReturnValue(false)],
  ])("keeps a spot for 30 days and no longer when %s, and gets it back later", async (_, fail) => {
    const place = google();
    const { id } = await newGame(place);
    fail(); // after the game: making one has a limit too
    await makeOlder(games, id, 26);
    await renewSpots();
    expect(await stored(games, id)).toMatchObject(SPOT);
    await makeOlder(games, id, 31);
    await renewSpots();
    const { id: placeId } = place.googlePlace;
    expect(await stored(games, id)).toEqual({ lat: null, lng: null, place: placeId, at: null });

    vi.mocked(hasPlaceSearch).mockReturnValue(true);
    vi.mocked(takeAttempt).mockResolvedValue(undefined);
    vi.mocked(details).mockResolvedValue({ id: placeId, point: SPOT, address: "", parts: [] });
    await renewSpots();
    expect(await stored(games, id)).toMatchObject({ ...SPOT, place: placeId });
  });
  it("doesn't ask for what nobody needs any more, and still drops its spot", async () => {
    const owner = await createOwner();
    const { id: removed } = await createVenue(owner, venueInput(google()));
    await removeVenue(owner, removed);
    const { id: played } = await newGame(google());
    await db
      .update(games)
      .set({ startsAt: daysAgo(1) })
      .where(eq(games.id, played));
    const ids = [(await stored(venues, removed)).place, (await stored(games, played)).place];
    await makeOlder(venues, removed, 31);
    await makeOlder(games, played, 31);
    await renewSpots();
    for (const id of ids) expect(asked()).not.toContain(id);
    expect((await stored(venues, removed)).lat).toBeNull();
    expect((await stored(games, played)).lat).toBeNull();
  });
});
