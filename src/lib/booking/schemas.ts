// src/lib/booking/schemas.ts
// Request validation at the /api/v1 boundary (spec §5). Pure: the create form reuses it.
import { z } from "zod";
import { optionalPoint } from "@/lib/map/point";
import { optionalGooglePlace } from "@/lib/places/schemas";
import { searchSchema } from "@/lib/search/text";
import { CITY_KEY_MAX } from "@/lib/venues/types";
import {
  CAPACITY_MAX,
  CAPACITY_MIN,
  LOCATION_MAX,
  NOTES_MAX,
  PAGE_SIZE,
  REQUEST_NOTE_MAX,
  SKILL_LEVELS,
  SPORT_KEYS,
  TIMES_OF_DAY,
  TITLE_MAX,
} from "./types";

// Postgres cannot store NUL, and would raise it as a 500.
export const noNul = (v: string) => !v.includes("\u0000");

// Up to the end of 2099, in UTC. An offset can push "9999" past the four digit years, which
// Postgres refuses as a 500. Early years pass: the schedule rule says they are in the past.
const instant = z.iso
  .datetime({ offset: true })
  .refine((v) => new Date(v).getUTCFullYear() <= 2099);

const text = (max: number) => z.string().trim().max(max).refine(noNul);
const optionalText = (max: number) =>
  text(max)
    .nullish()
    .transform((v) => (v ? v : null));

// App ids are UUIDv7 (lib/db/id.ts), except a game made with an Idempotency-Key, which
// takes the client's UUID. A plain shape check keeps malformed path params
// away from Postgres (which would raise 22P02 and surface as a 500).
export const idSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const title = z.string().trim().min(1).max(TITLE_MAX).refine(noNul);
const capacity = z.number().int().min(CAPACITY_MIN).max(CAPACITY_MAX);

// Where a game is: a part of a new game, and replaced as a whole when one is edited.
const placeFields = {
  locationText: optionalText(LOCATION_MAX),
  city: optionalText(CITY_KEY_MAX), // a city key; the write checks that it exists
  point: optionalPoint, // the exact spot of a typed place
  googlePlace: optionalGooglePlace, // what it was picked as on Google Maps
  venueId: idSchema.nullish().transform((v) => v ?? null), // a listed venue
};
const placeSchema = z.object(placeFields);
export type PlaceInput = z.output<typeof placeSchema>;
// a game is at a listed venue or at a typed place
const onePlace = (p: PlaceInput) => !p.venueId || !p.locationText;
// a listed venue brings its own city and spot, and neither of them alone is a place
const cityOfPlace = (p: PlaceInput) => !p.city || !!p.locationText;
const pointOfPlace = (p: PlaceInput) => (!p.point && !p.googlePlace) || !!p.locationText;

export const createGameSchema = z
  .object({
    sport: z.enum(SPORT_KEYS),
    title,
    startsAt: instant,
    endsAt: instant.nullish().transform((v) => v ?? null),
    capacity,
    ...placeFields,
    skillLevel: z
      .enum(SKILL_LEVELS)
      .nullish()
      .transform((v) => v ?? null),
    notes: optionalText(NOTES_MAX),
  })
  .refine(onePlace, { path: ["venueId"] })
  .refine(cityOfPlace, { path: ["city"] })
  .refine(pointOfPlace, { path: ["point"] });
export type CreateGameInput = z.output<typeof createGameSchema>;
export type CreateGameBody = z.input<typeof createGameSchema>;

// What an organizer can change. A field left out stays as it is, and null empties it.
// Strict: a sport can't change, and dropping it without a word would look like it did.
const gameChanges = {
  title: title.optional(),
  startsAt: instant.optional(),
  endsAt: instant.nullable().optional(),
  capacity: capacity.optional(),
  place: placeSchema
    .refine(onePlace, { path: ["venueId"] })
    .refine(cityOfPlace, { path: ["city"] })
    .refine(pointOfPlace, { path: ["point"] })
    .optional(),
  skillLevel: z.enum(SKILL_LEVELS).nullable().optional(),
  // not optionalText, which reads a field left out as an empty one
  notes: text(NOTES_MAX)
    .nullable()
    .transform((v) => v || null)
    .optional(),
};

export const requestSpotSchema = z.object({ note: optionalText(REQUEST_NOTE_MAX) });
const editGameSchema = z.strictObject({ action: z.literal("edit"), ...gameChanges });
export type EditGameInput = Omit<z.output<typeof editGameSchema>, "action">;
export type EditGameBody = Omit<z.input<typeof editGameSchema>, "action">;
export const gameActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel") }),
  editGameSchema,
]);
export const participationActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["approve", "decline", "remove", "cancel"]) }),
  // the player has seen the new time or place; `changedAt` says which change
  z.object({ action: z.literal("seen"), changedAt: z.iso.datetime() }),
]);
// A Baku date. The years are the ones Postgres can compare: see `instant`.
const day = z.iso.date().refine((v) => v >= "2000" && v < "2100");

// Several of `values`, separated by commas in the address. In their own order, each once.
const someOf = <const T extends readonly string[]>(values: T) =>
  z
    .string()
    .transform((v) => v.split(","))
    .pipe(z.array(z.enum(values)))
    .transform((picked) => values.filter((v): v is T[number] => picked.includes(v)));

// What narrows the open games. The list and its counts take the same ones.
export const gameFiltersSchema = z.object({
  sport: z.enum(SPORT_KEYS).optional(),
  venue: idSchema.optional(),
  city: z.string().trim().min(1).max(CITY_KEY_MAX).refine(noNul).optional(), // a city key
  day: day.optional(),
  q: searchSchema,
  time: someOf(TIMES_OF_DAY).optional(),
  level: someOf(SKILL_LEVELS).optional(),
  spots: z
    .literal("1")
    .transform(() => true as const)
    .optional(), // has spots left
});
export type GameFilters = z.output<typeof gameFiltersSchema>;
// How many items one page of a list holds, as a query string has it.
export const limitSchema = z
  .string()
  .regex(/^\d{1,2}$/)
  .transform(Number)
  .pipe(z.number().min(1).max(PAGE_SIZE));
export const listGamesQuerySchema = gameFiltersSchema.extend({
  limit: limitSchema.optional(),
  cursor: z.string().min(1).max(200).optional(),
});
export const myGamesQuerySchema = z.object({
  role: z.enum(["hosting", "playing"]),
  when: z.enum(["upcoming", "past"]),
});
export const sportSkillSchema = z.object({ level: z.enum(SKILL_LEVELS) });
export const sportParamSchema = z.enum(SPORT_KEYS);
