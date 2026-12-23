// src/lib/booking/schemas.ts
// Request validation at the /api/v1 boundary (spec §5). Pure: the create form reuses it.
import { z } from "zod";
import {
  CAPACITY_MAX,
  CAPACITY_MIN,
  LOCATION_MAX,
  NOTES_MAX,
  SKILL_LEVELS,
  SPORT_KEYS,
  TITLE_MAX,
} from "./types";

// Postgres cannot store NUL, and would raise it as a 500.
const noNul = (v: string) => !v.includes("\u0000");

// From 2000 to the end of 2099, in UTC. An offset can push "9999" past the four digit
// years, which Postgres refuses as a 500; earlier and later years are typing mistakes.
const instant = z.iso.datetime({ offset: true }).refine((v) => {
  const year = new Date(v).getUTCFullYear();
  return year >= 2000 && year <= 2099;
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(noNul)
    .nullish()
    .transform((v) => (v ? v : null));

export const createGameSchema = z.object({
  sport: z.enum(SPORT_KEYS),
  title: z.string().trim().min(1).max(TITLE_MAX).refine(noNul),
  startsAt: instant,
  endsAt: instant.nullish().transform((v) => v ?? null),
  capacity: z.number().int().min(CAPACITY_MIN).max(CAPACITY_MAX),
  locationText: optionalText(LOCATION_MAX),
  skillLevel: z
    .enum(SKILL_LEVELS)
    .nullish()
    .transform((v) => v ?? null),
  notes: optionalText(NOTES_MAX),
});
export type CreateGameInput = z.output<typeof createGameSchema>;
export type CreateGameBody = z.input<typeof createGameSchema>;

export const gameActionSchema = z.object({ action: z.literal("cancel") });
export const participationActionSchema = z.object({
  action: z.enum(["approve", "decline", "remove", "cancel"]),
});
export const listGamesQuerySchema = z.object({
  sport: z.enum(SPORT_KEYS).optional(),
  cursor: z.string().min(1).max(200).optional(),
});
export const myGamesQuerySchema = z.object({
  role: z.enum(["hosting", "playing"]),
  when: z.enum(["upcoming", "past"]),
});
export const sportSkillSchema = z.object({ level: z.enum(SKILL_LEVELS) });
export const sportParamSchema = z.enum(SPORT_KEYS);

// App ids are UUIDv7 (lib/db/id.ts), except a game made with an Idempotency-Key, which
// takes the client's UUID. A plain shape check keeps malformed path params
// away from Postgres (which would raise 22P02 and surface as a 500).
export const idSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
