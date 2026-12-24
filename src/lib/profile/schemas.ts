// src/lib/profile/schemas.ts
// Validation of a profile change at the /api/v1 boundary. Pure: the Profile screen reuses it.
import { z } from "zod";
import { personName } from "@/lib/auth/schemas";
import { noNul } from "@/lib/booking/schemas";
import { SPORT_KEYS } from "@/lib/booking/types";
import { AVATAR_KEYS, PHOTO_SIZES } from "./avatars";
import { CITY_KEY_MAX } from "@/lib/venues/types";

export const profileChangeSchema = z
  .object({
    name: personName.refine(noNul).optional(),
    // A city key; the write checks that it exists. Empty clears the city, left out keeps it.
    city: z
      .string()
      .max(CITY_KEY_MAX)
      .refine(noNul)
      .nullable()
      .transform((v) => v || null)
      .optional(),
    // The sports to see first. The list replaces the saved one: empty clears it, left out
    // keeps it.
    sports: z
      .array(z.enum(SPORT_KEYS))
      .max(SPORT_KEYS.length)
      .transform((picked) => SPORT_KEYS.filter((k) => picked.includes(k)))
      .optional(),
    // Takes the place of a photo, which is deleted.
    avatar: z.enum(AVATAR_KEYS).optional(),
  })
  .refine((c) => Object.values(c).some((v) => v !== undefined));
export type ProfileChange = z.output<typeof profileChangeSchema>;
export type ProfileChangeBody = z.input<typeof profileChangeSchema>;

export const photoSizeSchema = z.enum(PHOTO_SIZES).default("small");
