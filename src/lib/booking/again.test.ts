import { describe, expect, it } from "vitest";
import { copyGame } from "./again";
import { LOCATION_MAX, type GameDetail } from "./types";

const NOW = new Date("2026-06-03T08:00:00Z"); // Wednesday
const game: GameDetail = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  sport: "padel",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z", // Tuesday 19:30 in Baku
  endsAt: "2026-06-02T17:00:00.000Z",
  locationText: "School yard",
  venue: null,
  city: { key: "ganja", name: "Ganja" },
  point: null,
  googlePlace: null,
  skillLevel: "advanced",
  capacity: 4,
  confirmedCount: 1,
  spotsLeft: 3,
  status: "open",
  started: true,
  organizer: { id: "o", name: "Elvin", picture: "/avatars/any-1.svg" },
  going: [],
  viewer: {
    role: "organizer",
    participationId: null,
    status: "approved",
    cancelledBy: null,
    change: null,
  },
  pendingCount: 0,
  notes: "Bring water",
  roster: [],
  viewerLevel: null,
  waitlist: null,
};

const SPOT = { lat: 40.4, lng: 49.9 };
const GOOGLE = { id: "ChIJ1", ownSpot: false };

describe("copyGame", () => {
  it("keeps the details and moves the date to next week", () => {
    expect(copyGame({ ...game, point: SPOT, googlePlace: GOOGLE }, NOW)).toEqual({
      sport: "padel",
      title: "Tuesday Pickup",
      date: "2026-06-09",
      start: "19:30",
      end: "21:00",
      capacity: 4,
      place: { name: "School yard", city: "ganja", point: SPOT, googlePlace: GOOGLE },
      skillLevel: "advanced",
      notes: "Bring water",
    });
  });
  it("leaves empty what the game had not set", () => {
    const bare = { ...game, endsAt: null, locationText: null, notes: null, skillLevel: null };
    expect(copyGame(bare, NOW)).toMatchObject({
      end: "",
      place: null,
      notes: "",
      skillLevel: null,
    });
  });
  it("leaves out an end on another day, which the form refuses", () => {
    // 01:00 on Wednesday in Baku, still Tuesday in UTC
    expect(copyGame({ ...game, endsAt: "2026-06-02T21:00:00.000Z" }, NOW).end).toBe("");
  });
  it("types no place for a listed venue", () => {
    const venue = { id: "v", name: "Sahil Park", address: "12 Shore Street", city: game.city! };
    const copy = copyGame({ ...game, venue, point: SPOT }, NOW);
    expect(copy).toMatchObject({ place: null });
  });
  it("cuts a removed listing's name and address to what the form takes", () => {
    const locationText = "x".repeat(LOCATION_MAX + 50);
    expect(copyGame({ ...game, locationText }, NOW).place?.name).toHaveLength(LOCATION_MAX);
  });
});
