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

  // Guard against impossible dates (e.g., month 13, hour 25) that pass regex but throw
  if (Number.isNaN(Date.parse(startsAt))) return null;

  // Ensure the date is valid and in canonical form (no offset, no missing parts)
  let parsed: string;
  try {
    parsed = new Date(startsAt).toISOString();
  } catch {
    return null;
  }
  if (parsed !== startsAt) return null;

  // Sanity bound: reject dates before 1970 (Unix epoch) to avoid edge cases
  if (new Date(startsAt).getTime() < 0) return null;

  if (!idSchema.safeParse(id).success) return null;

  return { startsAt, id };
}
