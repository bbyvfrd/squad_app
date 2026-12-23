// src/lib/venues/cursor.ts
// Opaque keyset cursor for GET /venues, ordered by (name, id). Server only (Buffer).
import { z } from "zod";
import { idSchema, noNul } from "@/lib/booking/schemas";

export type VenueCursor = { name: string; id: string };

const cursorSchema = z.tuple([z.string().refine(noNul), idSchema]);

export function encodeVenueCursor(c: VenueCursor): string {
  return Buffer.from(JSON.stringify([c.name, c.id]), "utf8").toString("base64url");
}

export function decodeVenueCursor(s: string): VenueCursor | null {
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(Buffer.from(s, "base64url").toString("utf8")));
    return parsed.success ? { name: parsed.data[0], id: parsed.data[1] } : null;
  } catch {
    return null; // not JSON
  }
}
