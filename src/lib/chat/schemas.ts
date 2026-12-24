// Request validation at the /api/v1 boundary. Pure: the message box reuses the limit.
import { z } from "zod";
import { noNul } from "@/lib/booking/schemas";
import { MESSAGE_MAX } from "./types";

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(MESSAGE_MAX).refine(noNul),
});

// The numbers of messages and changes are Postgres integers.
const position = z.number().int().min(0).max(2_147_483_647);
const positionParam = z
  .string()
  .regex(/^\d{1,10}$/)
  .transform(Number)
  .pipe(position);

export const readChatQuerySchema = z
  .object({ since: positionParam.optional(), before: positionParam.optional() })
  .refine((q) => q.since === undefined || q.before === undefined);
export type ReadChatQuery = z.output<typeof readChatQuerySchema>;

export const markReadSchema = z.object({ seq: position });
