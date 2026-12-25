import { describe, expect, it } from "vitest";
import {
  createGameSchema,
  gameActionSchema,
  idSchema,
  listGamesQuerySchema,
  participationActionSchema,
} from "./schemas";

const VALID = {
  sport: "football",
  title: "  Tuesday Pickup  ",
  startsAt: "2026-06-02T15:30:00.000Z",
  capacity: 14,
};

describe("createGameSchema", () => {
  it("accepts the required fields and fills optional ones with null", () => {
    const r = createGameSchema.parse(VALID);
    expect(r).toEqual({
      sport: "football",
      title: "Tuesday Pickup",
      startsAt: "2026-06-02T15:30:00.000Z",
      endsAt: null,
      capacity: 14,
      locationText: null,
      city: null,
      point: null,
      googlePlace: null,
      venueId: null,
      skillLevel: null,
      notes: null,
    });
  });
  it("takes a listed venue or a typed place, never both", () => {
    const venueId = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    expect(createGameSchema.parse({ ...VALID, venueId })).toMatchObject({
      venueId,
      locationText: null,
    });
    expect(createGameSchema.parse({ ...VALID, venueId, locationText: "  " }).venueId).toBe(venueId);
    expect(createGameSchema.parse({ ...VALID, locationText: "Sahil Park" }).venueId).toBeNull();
    expect(
      createGameSchema.safeParse({ ...VALID, venueId, locationText: "Sahil Park" }).success,
    ).toBe(false);
    expect(createGameSchema.safeParse({ ...VALID, venueId: "nope" }).success).toBe(false);
  });
  it("takes a place on Google Maps for a typed place only", () => {
    const venueId = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    const googlePlace = { id: "ChIJ_a-1", ownSpot: false };
    const typed = { ...VALID, locationText: "School yard" };
    const accepts = (body: object) => createGameSchema.safeParse(body).success;
    expect(createGameSchema.parse({ ...typed, googlePlace }).googlePlace).toEqual(googlePlace);
    expect(accepts({ ...VALID, googlePlace })).toBe(false);
    expect(accepts({ ...VALID, venueId, googlePlace })).toBe(false);
    expect(accepts({ ...typed, googlePlace: { ...googlePlace, id: "a/b" } })).toBe(false);
  });
  it("takes an exact spot for a typed place only", () => {
    const venueId = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    const point = { lat: 40.4093, lng: 49.8671 };
    const typed = { ...VALID, locationText: "School yard" };
    const accepts = (body: object) => createGameSchema.safeParse(body).success;
    expect(createGameSchema.parse({ ...typed, point }).point).toEqual(point);
    expect(createGameSchema.parse({ ...typed, point: null }).point).toBeNull();
    expect(accepts({ ...VALID, point })).toBe(false);
    expect(accepts({ ...VALID, venueId, point })).toBe(false);
    expect(accepts({ ...typed, point: { lat: 91, lng: 0 } })).toBe(false);
  });
  it("takes a city for a typed place only", () => {
    const venueId = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    const typed = { ...VALID, locationText: "School yard" };
    const accepts = (body: object) => createGameSchema.safeParse(body).success;
    expect(createGameSchema.parse({ ...typed, city: "ganja" }).city).toBe("ganja");
    for (const city of [null, "", "  "]) {
      expect(createGameSchema.parse({ ...typed, city }).city).toBeNull();
      expect(accepts({ ...VALID, city })).toBe(true);
      expect(accepts({ ...VALID, venueId, city })).toBe(true);
    }
    expect(accepts({ ...VALID, city: "ganja" })).toBe(false);
    expect(accepts({ ...VALID, locationText: "  ", city: "ganja" })).toBe(false);
    expect(accepts({ ...VALID, venueId, city: "ganja" })).toBe(false);
    expect(accepts({ ...typed, city: "a\u0000" })).toBe(false);
    expect(accepts({ ...typed, city: "a".repeat(41) })).toBe(false);
    expect(accepts({ ...typed, city: 1 })).toBe(false);
  });
  it("turns empty optional text into null", () => {
    expect(createGameSchema.parse({ ...VALID, locationText: "   ", notes: "" })).toMatchObject({
      locationText: null,
      notes: null,
    });
  });
  it("accepts an offset start time", () => {
    expect(
      createGameSchema.safeParse({ ...VALID, startsAt: "2026-06-02T19:30:00+04:00" }).success,
    ).toBe(true);
  });
  it("rejects bad capacity, sport, title and zoneless times", () => {
    expect(createGameSchema.safeParse({ ...VALID, capacity: 1 }).success).toBe(false);
    expect(createGameSchema.safeParse({ ...VALID, capacity: 101 }).success).toBe(false);
    expect(createGameSchema.safeParse({ ...VALID, sport: "cricket" }).success).toBe(false);
    expect(createGameSchema.safeParse({ ...VALID, title: "   " }).success).toBe(false);
    expect(createGameSchema.safeParse({ ...VALID, startsAt: "2026-06-02T19:30:00" }).success).toBe(
      false,
    );
  });
});

describe("createGameSchema, values the database cannot take", () => {
  it.each(["title", "locationText", "notes"])("rejects a NUL character in %s", (field) => {
    expect(createGameSchema.safeParse({ ...VALID, [field]: "Pitch\u0000two" }).success).toBe(false);
  });
  it.each(["startsAt", "endsAt"])("takes %s up to the end of 2099, in UTC", (field) => {
    const ok = (at: string) => createGameSchema.safeParse({ ...VALID, [field]: at }).success;
    expect(ok("0026-06-01T18:00:00Z")).toBe(true); // a mistyped year: the "in the past" rule answers
    expect(ok("2099-12-31T23:59:59Z")).toBe(true);
    expect(ok("2100-01-01T00:00:00Z")).toBe(false);
    expect(ok("9999-12-31T23:59:59-12:00")).toBe(false); // the year 10000 in UTC
  });
});

describe("editing a game", () => {
  const edit = (changes: object) => gameActionSchema.safeParse({ action: "edit", ...changes });

  it("keeps a field left out apart from an emptied one", () => {
    expect(edit({}).data).toEqual({ action: "edit" });
    expect(edit({ notes: " ", endsAt: null, skillLevel: null }).data).toEqual({
      action: "edit",
      notes: null,
      endsAt: null,
      skillLevel: null,
    });
  });
  it("replaces the place as a whole, by the rules of a new game", () => {
    expect(edit({ place: { locationText: "Yard" } }).data).toEqual({
      action: "edit",
      place: { locationText: "Yard", city: null, point: null, googlePlace: null, venueId: null },
    });
    const venueId = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    expect(edit({ place: { locationText: "Yard", venueId } }).success).toBe(false);
    expect(edit({ place: { city: "baku" } }).success).toBe(false);
  });
  it.each([{ title: " " }, { startsAt: null }, { capacity: 1 }, { sport: "tennis" }])(
    "refuses %o",
    (changes) => expect(edit(changes).success).toBe(false),
  );
});

describe("small schemas", () => {
  it("validates actions, sport filters and ids", () => {
    expect(participationActionSchema.safeParse({ action: "approve" }).success).toBe(true);
    expect(participationActionSchema.safeParse({ action: "join" }).success).toBe(false);
    expect(listGamesQuerySchema.safeParse({ sport: "cricket" }).success).toBe(false);
    expect(idSchema.safeParse("0198f1b2-7c3a-7d4e-8f00-123456789abc").success).toBe(true);
    expect(idSchema.safeParse("not-a-uuid").success).toBe(false);
  });
});
