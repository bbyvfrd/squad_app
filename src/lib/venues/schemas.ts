// src/lib/venues/schemas.ts
// Venue validation at the /api/v1 boundary (venues spec §4). Pure: the owner forms reuse it.
import { z } from "zod";
import { idSchema, limitSchema, noNul } from "@/lib/booking/schemas";
import { SPORT_KEYS } from "@/lib/booking/types";
import { optionalPoint } from "@/lib/map/point";
import { optionalGooglePlace } from "@/lib/places/schemas";
import { searchSchema } from "@/lib/search/text";
import {
  ADDRESS_MAX,
  AMENITY_KEYS,
  BUSINESS_MAX,
  CITY_KEY_MAX,
  DESCRIPTION_MAX,
  MAX_PRICE,
  NAME_MAX,
  PHOTO_CAP,
  PHOTO_SIZES,
  PRICE_MAX,
  PRICE_UNITS,
  VENUE_ORDERS,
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
  city: requiredText(CITY_KEY_MAX), // a city key; the write checks that it exists
  address: requiredText(ADDRESS_MAX),
  point: optionalPoint, // the exact spot
  googlePlace: optionalGooglePlace, // what it was picked as on Google Maps
  phone,
  amenities: z
    .array(z.enum(AMENITY_KEYS))
    .default([])
    .transform((chosen) => AMENITY_KEYS.filter((k) => chosen.includes(k))),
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

export const photoSizeSchema = z.enum(PHOTO_SIZES).default("page");

// The photos a venue keeps, in their new order. Postgres returns ids in lower case.
export const photoOrderSchema = z.object({
  ids: z
    .array(idSchema.toLowerCase())
    .max(PHOTO_CAP)
    .refine((ids) => new Set(ids).size === ids.length),
});

// The most a venue may cost. The top of the slider is any price, so it comes out as none.
const maxPrice = z
  .string()
  .regex(/^[1-9]\d{0,2}$/)
  .transform(Number)
  .pipe(z.number().min(MAX_PRICE.from).max(MAX_PRICE.to).multipleOf(MAX_PRICE.step))
  .transform((v) => (v === MAX_PRICE.to ? undefined : v));

// What narrows the venues. The list and its count take the same ones.
export const venueFiltersSchema = z
  .object({
    sport: z.enum(SPORT_KEYS).optional(),
    city: text(CITY_KEY_MAX).optional(),
    q: searchSchema,
    unit: z.enum(PRICE_UNITS).optional(), // alone: priced this way, at any price
    maxPrice: maxPrice.optional(),
    games: z
      .literal("1")
      .transform(() => true as const)
      .optional(), // has upcoming games
  })
  // 40 an hour and 40 a visit are not the same price
  .refine((q) => !q.maxPrice || !!q.unit, { path: ["maxPrice"] });
export type VenueFilters = z.output<typeof venueFiltersSchema>;
export const listVenuesQuerySchema = venueFiltersSchema.safeExtend({
  sort: z.enum(VENUE_ORDERS).optional(),
  limit: limitSchema.optional(),
  cursor: z.string().min(1).max(500).optional(),
});
