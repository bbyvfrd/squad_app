// src/lib/venues/reads.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createUser } from "@/lib/booking/booking.fixtures";
import { client, db } from "@/lib/db/client";
import { venueOwnerProfiles } from "@/lib/db/schema";
import { getVenueProfile } from "./reads";

afterAll(async () => {
  await client.end();
});

describe("getVenueProfile", () => {
  it("reads one owner's business details, or null", async () => {
    const owner = await createUser("Profile Owner");
    const other = await createUser("Profile Stranger");
    await db
      .insert(venueOwnerProfiles)
      .values({ profileId: owner, businessName: "Sahil Sports", contactPhone: "+994005550101" });

    await expect(getVenueProfile(owner)).resolves.toEqual({
      businessName: "Sahil Sports",
      contactPhone: "+994005550101",
    });
    await expect(getVenueProfile(other)).resolves.toBeNull();
  });
});
