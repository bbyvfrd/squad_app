// src/lib/venues/schemas.ts
// Venue validation at the /api/v1 boundary (venues spec §4). Pure: the owner forms reuse it.
import { z } from "zod";
import { limitSchema, noNul } from "@/lib/booking/schemas";
import { SPORT_KEYS } from "@/lib/booking/types";
import { searchSchema } from "@/lib/search/text";
import {
  ADDRESS_MAX,
  BUSINESS_MAX,
  DESCRIPTION_MAX,
  NAME_MAX,
  PRICE_MAX,
  PRICE_UNITS,
} from "./types";

// NFC: a letter typed as a base and a mark is stored, counted and searched as one.
const text = (max: number) => z.string().normalize("NFC").trim().max(max).refine(noNul);
const requiredText = (max: number) => text(max).min(1);

// Short numbers such as four digit hotlines are allowed.
const phone = z
  .string()
  .transform((v) => v.replace(/[\s()[\]\p{Pd}]/gu, ""))
  .pipe(z.string().regex(/^\+?\d{4,15}$/));

const price = z.object({
  amount: z.number().int().min(1).max(PRICE_MAX),
  unit: z.enum(PRICE_UNITS),
});

export const venueSchema = z.object({
  name: requiredText(NAME_MAX),
  sports: z
    .array(z.enum(SPORT_KEYS))
    .min(1)
    .transform((chosen) => SPORT_KEYS.filter((k) => chosen.includes(k))),
  city: requiredText(40), // a city key; the write checks that it exists
  address: requiredText(ADDRESS_MAX),
  phone,
  description: text(DESCRIPTION_MAX)
    .nullish()
    .transform((v) => v || null),
  price: price.nullish().transform((v) => v ?? null),
});
export type VenueInput = z.output<typeof venueSchema>;
export type VenueBody = z.input<typeof venueSchema>;

export const venueProfileSchema = z.object({
  businessName: requiredText(BUSINESS_MAX),
  contactPhone: phone,
});
export type VenueProfileInput = z.output<typeof venueProfileSchema>;

export const listVenuesQuerySchema = z.object({
  sport: z.enum(SPORT_KEYS).optional(),
  city: text(40).optional(),
  q: searchSchema,
  limit: limitSchema.optional(),
  cursor: z.string().min(1).max(500).optional(),
});
