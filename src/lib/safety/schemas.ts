// src/lib/safety/schemas.ts
// Validation of a report at the /api/v1 boundary. Pure: the report form reuses it.
import { z } from "zod";
import { idSchema, noNul } from "@/lib/booking/schemas";
import { DETAILS_MAX, REPORT_REASONS } from "./types";

export const reportSchema = z
  .object({
    playerId: idSchema.toLowerCase(), // as Postgres returns ids
    gameId: idSchema.optional(), // the game it is about, or the one of the message
    messageId: idSchema.optional(),
    reason: z.enum(REPORT_REASONS),
    details: z
      .string()
      .trim()
      .max(DETAILS_MAX)
      .refine(noNul)
      .optional()
      .transform((v) => v || null),
  })
  // "Something else" says nothing by itself
  .refine((r) => r.reason !== "other" || r.details !== null, { path: ["details"] });
export type ReportInput = z.output<typeof reportSchema>;
export type ReportBody = z.input<typeof reportSchema>;
