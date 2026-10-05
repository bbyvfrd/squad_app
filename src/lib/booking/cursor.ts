// src/lib/booking/cursor.ts
// Opaque keyset cursor for GET /games, ordered by (starts_at, id). Server only (Buffer).
import { idSchema } from "./schemas";

export type Cursor = { startsAt: string; id: string };

export function encodeCursor(c: Cursor): string {
  return Buffer.from(`${c.startsAt}|${c.id}`, "utf8").toString("base64url");
}

export function decodeCursor(s: string): Cursor | null {
  const raw = Buffer.from(s, "base64url").toString("utf8");
  const [startsAt, id, ...rest] = raw.split("|");
  if (rest.length || !startsAt || !id) return null;

  // Require canonical UTC ISO 8601 format: YYYY-MM-DDTHH:mm:ss.sssZ
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(startsAt)) return null;

  // Ensure the date is valid and in canonical form (no offset, no missing parts)
  const parsed = new Date(startsAt).toISOString();
  if (parsed !== startsAt) return null;

  // Reject dates before 1970 (Unix epoch) which Postgres may reject
  if (new Date(startsAt).getTime() < 0) return null;

  if (!idSchema.safeParse(id).success) return null;

  return { startsAt, id };
}
