// src/lib/profile/schemas.ts
// Validation of a profile change at the /api/v1 boundary. Pure: the Profile screen reuses it.
import { z } from "zod";
import { personName } from "@/lib/auth/schemas";
import { noNul } from "@/lib/booking/schemas";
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
  })
  .refine((c) => c.name !== undefined || c.city !== undefined);
export type ProfileChange = z.output<typeof profileChangeSchema>;
export type ProfileChangeBody = z.input<typeof profileChangeSchema>;
