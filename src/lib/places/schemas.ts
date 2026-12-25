// src/lib/places/schemas.ts
// Place search at the /api/v1 boundary (place search spec). Pure.
import { z } from "zod";
import { pointSchema } from "@/lib/map/point";
import { SEARCH_MAX } from "@/lib/search/text";
import { PLACE_ID_MAX, SEARCH_MIN } from "./types";

export const placeIdSchema = z
  .string()
  .max(PLACE_ID_MAX)
  .regex(/^[\w-]+$/);

export const optionalGooglePlace = z
  .object({ id: placeIdSchema, ownSpot: z.boolean() })
  .nullish()
  .transform((v) => v ?? null);

// One search, from the first letter to the picked place. Google bills them together.
const session = z.uuid().optional();

export const searchPlacesSchema = z.object({
  q: z
    .string()
    .normalize("NFC")
    .trim()
    .min(SEARCH_MIN)
    .max(SEARCH_MAX)
    .refine((v) => !v.includes("\u0000")),
  // "40.38,49.85": what is close to it comes first
  near: z
    .string()
    .transform((v) => {
      const [lat, lng, ...rest] = v.split(",").map((n) => (n.trim() ? Number(n) : NaN));
      return rest.length ? null : { lat, lng };
    })
    .pipe(pointSchema)
    .optional(),
  session,
});
export type PlaceSearch = z.output<typeof searchPlacesSchema>;

export const placeQuerySchema = z.object({ session });
