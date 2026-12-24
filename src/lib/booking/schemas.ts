// src/lib/booking/schemas.ts
// Request validation at the /api/v1 boundary (spec §5). Pure: the create form reuses it.
import { z } from "zod";
import { optionalPoint } from "@/lib/map/point";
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

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(noNul)
    .nullish()
    .transform((v) => (v ? v : null));

// App ids are UUIDv7 (lib/db/id.ts), except a game made with an Idempotency-Key, which
// takes the client's UUID. A plain shape check keeps malformed path params
// away from Postgres (which would raise 22P02 and surface as a 500).
export const idSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

export const createGameSchema = z
  .object({
    sport: z.enum(SPORT_KEYS),
    title: z.string().trim().min(1).max(TITLE_MAX).refine(noNul),
    startsAt: instant,
    endsAt: instant.nullish().transform((v) => v ?? null),
    capacity: z.number().int().min(CAPACITY_MIN).max(CAPACITY_MAX),
    locationText: optionalText(LOCATION_MAX),
    city: optionalText(CITY_KEY_MAX), // a city key; the write checks that it exists
    point: optionalPoint, // the exact spot of a typed place
    venueId: idSchema.nullish().transform((v) => v ?? null), // a listed venue
    skillLevel: z
      .enum(SKILL_LEVELS)
      .nullish()
      .transform((v) => v ?? null),
    notes: optionalText(NOTES_MAX),
  })
  // a game is at a listed venue or at a typed place
  .refine((g) => !g.venueId || !g.locationText, { path: ["venueId"] })
  // a listed venue brings its own city and spot, and neither of them alone is a place
  .refine((g) => !g.city || !!g.locationText, { path: ["city"] })
  .refine((g) => !g.point || !!g.locationText, { path: ["point"] });
export type CreateGameInput = z.output<typeof createGameSchema>;
export type CreateGameBody = z.input<typeof createGameSchema>;

export const requestSpotSchema = z.object({ note: optionalText(REQUEST_NOTE_MAX) });
export const gameActionSchema = z.object({ action: z.literal("cancel") });
export const participationActionSchema = z.object({
  action: z.enum(["approve", "decline", "remove", "cancel"]),
});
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
