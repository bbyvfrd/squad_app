// src/lib/venues/scripts.integration.test.ts
// Runs the founder's scripts the way a person does, against the local database.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { asc, eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { profiles, venueOwnerProfiles, venues } from "@/lib/db/schema";
import { DEMO_OWNERS, DEMO_VENUES } from "../../../scripts/lib/demo-venues.mjs";
import { getVenue } from "./reads";

const run = promisify(execFile);
const seed = (args: string[], env: Record<string, string> = {}) =>
  run("node", ["scripts/seed-demo-venues.mjs", ...args], {
    // This is also the demo accounts' password on a machine where this test made them.
    env: { ...process.env, DEMO_VENUE_PASSWORD: "local-demo-venues", ...env },
  });

const IDS = DEMO_VENUES.map((v) => v.id);
const [SAHIL] = IDS;
const rows = () => db.select().from(venues).where(inArray(venues.id, IDS)).orderBy(asc(venues.id));

afterAll(async () => {
  await client.end();
});

describe("seed-demo-venues", { timeout: 30_000 }, () => {
  it("makes the same 12 venues however often it runs", async () => {
    await seed(["--target", "local", "--yes"]);
    const first = await rows();
    expect(first.map((v) => v.id)).toEqual([...IDS].sort());

    await seed(["--target", "local", "--yes"]);
    const again = await rows();
    const facts = (list: typeof first) => list.map(({ updatedAt: _, ...v }) => v);
    expect(facts(again)).toEqual(facts(first));

    for (const { id, owner: _, ...listing } of DEMO_VENUES) {
      await expect(getVenue(id)).resolves.toMatchObject({
        ...listing,
        city: { key: listing.city },
      });
    }
  });

  it("gives them to venue accounts that are set up", async () => {
    const owners = await db
      .selectDistinct({ type: profiles.accountType, business: venueOwnerProfiles.businessName })
      .from(venues)
      .innerJoin(profiles, eq(profiles.id, venues.ownerId))
      .innerJoin(venueOwnerProfiles, eq(venueOwnerProfiles.profileId, venues.ownerId))
      .where(inArray(venues.id, IDS));
    expect(owners).toHaveLength(DEMO_OWNERS.length);
    for (const o of owners) {
      expect(o.type).toBe("venue");
      expect(DEMO_OWNERS.map((d) => d.businessName)).toContain(o.business);
    }
  });

  it("writes nothing without --yes, and puts a removed venue back with it", async () => {
    await db
      .update(venues)
      .set({ name: "Renamed", deletedAt: new Date() })
      .where(eq(venues.id, SAHIL));
    const before = await rows();

    const { stdout } = await seed(["--target", "local"]);
    expect(stdout).toContain("Nothing was written");
    expect(await rows()).toEqual(before);

    await seed(["--target", "local", "--yes"]);
    await expect(getVenue(SAHIL)).resolves.toMatchObject({ name: "Sahil Park" });
  });

  it.each([
    ["production", ["--target", "production", "--yes"]],
    ["staging at this address", ["--target", "staging", "--yes"]],
    ["no target", ["--yes"]],
  ])("refuses %s", async (_, args) => {
    const before = await rows();
    await expect(seed(args)).rejects.toMatchObject({ code: 1 });
    expect(await rows()).toEqual(before);
  });
});
