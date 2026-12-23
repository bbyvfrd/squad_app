// src/lib/venues/writes.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { getAccountType } from "@/lib/auth/account";
import { createUser } from "@/lib/booking/booking.fixtures";
import { client } from "@/lib/db/client";
import { getVenueProfile } from "./reads";
import { createVenueProfile } from "./writes";

afterAll(async () => {
  await client.end();
});

const FIRST = { businessName: "Sahil Sports", contactPhone: "+994005550101" };
const SECOND = { businessName: "Another Name", contactPhone: "1234" };

describe("createVenueProfile", () => {
  it("makes an undecided account a venue, with its business details", async () => {
    const id = await createUser("New Venue");
    await expect(createVenueProfile(id, FIRST)).resolves.toEqual({ existing: false });
    expect(await getAccountType(id)).toBe("venue");
    expect(await getVenueProfile(id)).toEqual(FIRST);
  });

  it("setup twice keeps the first details", async () => {
    const id = await createUser("Repeated Setup");
    await createVenueProfile(id, FIRST);
    await expect(createVenueProfile(id, SECOND)).resolves.toEqual({ existing: true });
    expect(await getVenueProfile(id)).toEqual(FIRST);
  });

  it("two setups at once make one profile", async () => {
    for (let round = 0; round < 5; round++) {
      const id = await createUser(`Racing Setup ${round}`);
      const results = await Promise.all([
        createVenueProfile(id, FIRST),
        createVenueProfile(id, SECOND),
      ]);
      expect(results.filter((r) => r.existing)).toHaveLength(1);
      expect(await getVenueProfile(id)).toEqual(results[0].existing ? SECOND : FIRST);
    }
  });

  it("refuses a player and leaves no profile behind", async () => {
    const id = await createUser("Player At Setup");
    await ensureClientProfile(id);
    await expect(createVenueProfile(id, FIRST)).rejects.toMatchObject({
      code: "WRONG_ACCOUNT_TYPE",
      status: 403,
    });
    expect(await getAccountType(id)).toBe("player");
    expect(await getVenueProfile(id)).toBeNull();
  });
});
