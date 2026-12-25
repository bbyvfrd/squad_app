// src/lib/booking/types.ts
// Core loop vocabulary (spec §5). Pure: safe in server and browser code.
import type { Point } from "@/lib/map/point";
import type { GooglePlace } from "@/lib/places/types";
import type { City } from "@/lib/venues/types";

export const SPORT_KEYS = [
  "football",
  "basketball",
  "tennis",
  "volleyball",
  "padel",
  "running",
  "gym",
  "swimming",
] as const;
export type SportKey = (typeof SPORT_KEYS)[number];

// Ordered low to high, mirroring the skill_level enum (schema.ts).
export const SKILL_LEVELS = [
  "beginner",
  "intermediate",
  "amateur",
  "advanced",
  "professional",
] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

// In the order of the day. The hours are in time.ts.
export const TIMES_OF_DAY = ["morning", "afternoon", "evening", "night"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export type ParticipationStatus = "requested" | "approved" | "declined" | "cancelled";
export type Actor = "player" | "organizer";
export type GameDisplayStatus = "open" | "full" | "cancelled";
export type ParticipationAction = "approve" | "decline" | "remove" | "cancel";

export const CAPACITY_MIN = 2; // the organizer fills one spot (D9, D15)
export const CAPACITY_MAX = 100;
export const TITLE_MAX = 80;
export const LOCATION_MAX = 120;
export const NOTES_MAX = 1000;
export const REQUEST_NOTE_MAX = 200; // the database checks it too
export const PAGE_SIZE = 20;
export const MAP_MAX = 300; // the most a map view shows at once

// `picture` is the address of their photo, or of an avatar: everyone has one.
export type Person = { id: string; name: string; picture: string };

// The listed venue a game is at. null when the place was typed, not set, or the listing
// was removed.
export type GameVenue = { id: string; name: string; address: string; city: City } | null;

// When and where a game is, as a player reads it.
export type GameTerms = {
  startsAt: string; // ISO 8601 UTC
  endsAt: string | null;
  place: string | null; // on one line
};

// The terms a player last knew, once the organizer has changed them.
export type GameChange = GameTerms & {
  at: string; // when they last changed, ISO 8601 UTC
};

export type Viewer = {
  role: "organizer" | "player";
  participationId: string | null;
  status: ParticipationStatus | null; // null = no request yet
  cancelledBy: Actor | null;
  change: GameChange | null; // only while the viewer holds or waits for a spot
};

// The pending requests of a full game, in the order they were made.
export type Waitlist = {
  count: number;
  position: number | null; // the viewer's own place, from 1
};

export type GameSummary = {
  id: string;
  sport: SportKey;
  title: string;
  startsAt: string; // ISO 8601 UTC
  endsAt: string | null;
  locationText: string | null; // for a live venue, its current name and address
  venue: GameVenue;
  city: City | null; // a live venue's current one, otherwise the one saved with the game
  point: Point | null; // the exact spot, from the same place as the city
  skillLevel: SkillLevel | null; // null = all levels
  capacity: number;
  confirmedCount: number; // approved participations, organizer included
  spotsLeft: number;
  status: GameDisplayStatus;
  started: boolean;
  organizer: Person;
  going: Person[]; // first 3 confirmed, organizer first
  viewer: Viewer;
  pendingCount: number | null; // only when the viewer is the organizer
};

export type GameDetail = GameSummary & {
  googlePlace: GooglePlace | null; // the place on Google Maps, from where the spot is
  notes: string | null;
  roster: Person[]; // every confirmed player, organizer first
  viewerLevel: SkillLevel | null; // the viewer's level for this game's sport
  waitlist: Waitlist | null; // null while the game has spots left
};

// What the invite page shows someone without an account: no players, no notes, and only the
// organizer's first name, and the place in words but not its spot. See getGameInvite.
export type GameInvite = Omit<
  GameSummary,
  "organizer" | "going" | "viewer" | "pendingCount" | "point"
> & {
  organizerFirstName: string;
};

export type RequestRow = {
  id: string;
  player: Person;
  isOrganizer: boolean;
  status: ParticipationStatus;
  cancelledBy: Actor | null;
  level: SkillLevel | null; // the player's level for this game's sport
  note: string | null; // what the player wrote to the organizer with the request
  changeUnseen: boolean; // the time or place changed, and the player hasn't said they saw it
  requestedAt: string;
  decidedAt: string | null;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

// `days` is the slider's: 14 Baku dates, today first.
export type GameCounts = { total: number; days: { date: string; count: number }[] };
