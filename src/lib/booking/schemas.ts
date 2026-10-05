// src/lib/booking/schemas.ts
// Request validation at the /api/v1 boundary (spec §5). Pure: the create form reuses it.
import { z } from "zod";
import { CAPACITY_MAX, CAPACITY_MIN, SKILL_LEVELS, SPORT_KEYS } from "./types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const createGameSchema = z.object({
  sport: z.enum(SPORT_KEYS),
  title: z.string().trim().min(1).max(80),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z
    .string()
    .datetime({ offset: true })
    .nullish()
    .transform((v) => v ?? null),
  capacity: z.number().int().min(CAPACITY_MIN).max(CAPACITY_MAX),
  locationText: optionalText(120),
  skillLevel: z
    .enum(SKILL_LEVELS)
    .nullish()
    .transform((v) => v ?? null),
  notes: optionalText(1000),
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

// App ids are UUIDv7 (lib/db/id.ts); a plain shape check keeps malformed path params
// away from Postgres (which would raise 22P02 and surface as a 500).
export const idSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
