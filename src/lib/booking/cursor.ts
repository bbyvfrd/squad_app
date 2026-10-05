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
  if (Number.isNaN(Date.parse(startsAt)) || !idSchema.safeParse(id).success) return null;
  return { startsAt: new Date(startsAt).toISOString(), id };
}
