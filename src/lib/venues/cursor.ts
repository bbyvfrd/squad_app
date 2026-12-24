// src/lib/venues/cursor.ts
// Opaque keyset cursors for GET /venues, one for each order: (name, id), and
// (price, name, id). They differ in length, so neither passes for the other. Server only
// (Buffer).
import { z } from "zod";
import { idSchema, noNul } from "@/lib/booking/schemas";
import { PRICE_MAX, PRICE_UNITS, type Price } from "./types";

export type VenueCursor = { name: string; id: string };
export type PriceCursor = VenueCursor & { price: Price | null };

const name = z.string().refine(noNul);
const nameCursor = z.tuple([name, idSchema]);
const priceCursor = z.union([
  z.tuple([z.enum(PRICE_UNITS), z.number().int().min(1).max(PRICE_MAX), name, idSchema]),
  z.tuple([z.null(), z.null(), name, idSchema]),
]);

const encode = (parts: unknown[]) =>
  Buffer.from(JSON.stringify(parts), "utf8").toString("base64url");

function decode<T>(schema: z.ZodType<T>, s: string): T | null {
  try {
    return schema.safeParse(JSON.parse(Buffer.from(s, "base64url").toString("utf8"))).data ?? null;
  } catch {
    return null; // not JSON
  }
}

export const encodeVenueCursor = (c: VenueCursor): string => encode([c.name, c.id]);

export function decodeVenueCursor(s: string): VenueCursor | null {
  const parts = decode(nameCursor, s);
  return parts && { name: parts[0], id: parts[1] };
}

export const encodePriceCursor = ({ price, name, id }: PriceCursor): string =>
  encode([price?.unit ?? null, price?.amount ?? null, name, id]);

export function decodePriceCursor(s: string): PriceCursor | null {
  const parts = decode(priceCursor, s);
  if (!parts) return null;
  const [unit, amount, name, id] = parts;
  return { price: unit && { unit, amount }, name, id };
}
