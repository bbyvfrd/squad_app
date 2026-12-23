// src/lib/venues/scripts.integration.test.ts
// Runs the founder's scripts the way a person does, against the local database.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { asc, eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { createUser, gameInput } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { requestSpot } from "@/lib/booking/participations";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import {
  clientProfiles,
  games,
  participations,
  profiles,
  venueOwnerProfiles,
  venues,
} from "@/lib/db/schema";
import { DEMO_OWNERS, DEMO_VENUES } from "../../../scripts/lib/demo-venues.mjs";
import { getVenue } from "./reads";
import { createOwner, insertVenue } from "./venues.fixtures";

const run = promisify(execFile);
const seed = (args: string[], env: Record<string, string> = {}) =>
  run("node", ["scripts/seed-demo-venues.mjs", ...args], {
    // This is also the demo accounts' password on a machine where this test made them.
    env: { ...process.env, DEMO_VENUE_PASSWORD: "local-demo-venues", ...env },
  });

const script = (name: string, args: string[]) => run("node", [`scripts/${name}.mjs`, ...args]);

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

describe("remove-venue", { timeout: 30_000 }, () => {
  it("only says what it would do, until told to do it", async () => {
    const id = await insertVenue(await createOwner("Closing Sports"), { name: "Closing Hall" });

    const { stdout } = await script("remove-venue", [id]);
    expect(stdout).toContain("Closing Hall");
    expect(stdout).toContain("Closing Sports");
    expect(stdout).toContain("Nothing was written");
    await expect(getVenue(id)).resolves.toMatchObject({ id });

    await script("remove-venue", [id, "--yes"]);
    const [row] = await db.select().from(venues).where(eq(venues.id, id));
    expect(row.deletedAt).not.toBeNull();
    await expect(getVenue(id)).rejects.toMatchObject({ code: "NOT_FOUND" });

    // a second run changes nothing, and says so
    await expect(script("remove-venue", [id, "--yes"])).rejects.toMatchObject({ code: 1 });
    const [again] = await db.select().from(venues).where(eq(venues.id, id));
    expect(again).toEqual(row);
  });

  it.each([
    ["an unknown id", newId()],
    ["something that is not an id", "Sahil Park"],
  ])("exits 1 for %s", async (_, id) => {
    await expect(script("remove-venue", [id, "--yes"])).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("no live venue"),
    });
  });
});

describe("set-account-type", { timeout: 60_000 }, () => {
  const DETAILS = ["--business-name", "Switched Sports", "--phone", "+994 00 555 01 01"];
  const emailOf = async (id: string) =>
    (await client<{ email: string }[]>`select email from auth.users where id = ${id}`)[0].email;
  const state = async (id: string) => {
    const [row] = await db
      .select({
        type: profiles.accountType,
        player: clientProfiles.profileId,
        business: venueOwnerProfiles.businessName,
        phone: venueOwnerProfiles.contactPhone,
      })
      .from(profiles)
      .leftJoin(clientProfiles, eq(clientProfiles.profileId, profiles.id))
      .leftJoin(venueOwnerProfiles, eq(venueOwnerProfiles.profileId, profiles.id))
      .where(eq(profiles.id, id));
    return { ...row, player: row.player !== null };
  };
  const PLAYER = { type: "player", player: true, business: null, phone: null };
  const VENUE = {
    type: "venue",
    player: false,
    business: "Switched Sports",
    phone: "+994005550101",
  };
  async function createPlayer() {
    const id = await createUser("Script Player");
    await ensureClientProfile(id);
    return id;
  }

  it("switches a clean account to a venue and back", async () => {
    const id = await createPlayer();
    const email = await emailOf(id);

    const { stdout } = await script("set-account-type", [email, "venue", ...DETAILS]);
    expect(stdout).toContain("Nothing was written");
    expect(await state(id)).toEqual(PLAYER);

    // an address is stored in lower case, however it is typed
    await script("set-account-type", [email.toUpperCase(), "venue", ...DETAILS, "--yes"]);
    expect(await state(id)).toEqual(VENUE);

    await script("set-account-type", [email, "player"]);
    expect(await state(id)).toEqual(VENUE);

    await script("set-account-type", [email, "player", "--yes"]);
    expect(await state(id)).toEqual({ ...PLAYER, player: false });
    // the first visit to /app adds the rest, as for any player
    await ensureClientProfile(id);
    expect(await state(id)).toEqual(PLAYER);
  });

  it("settles an account that has not chosen", async () => {
    const id = await createUser("Script Undecided");
    await script("set-account-type", [await emailOf(id), "venue", ...DETAILS, "--yes"]);
    expect(await state(id)).toEqual(VENUE);
  });

  it("changes nothing for an account that already has the type", async () => {
    const id = await createOwner("Kept Sports");
    const before = await state(id);
    const { stdout } = await script("set-account-type", [
      await emailOf(id),
      "venue",
      ...DETAILS,
      "--yes",
    ]);
    expect(stdout).toContain("already");
    expect(await state(id)).toEqual(before);
  });

  it("refuses an account with a game, even a cancelled or deleted one", async () => {
    const id = await createPlayer();
    const { id: gameId } = await createGame(id, gameInput());
    await db
      .update(games)
      .set({ status: "cancelled", deletedAt: new Date() })
      .where(eq(games.id, gameId));
    await expect(
      script("set-account-type", [await emailOf(id), "venue", ...DETAILS, "--yes"]),
    ).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("1 game") });
    expect(await state(id)).toEqual(PLAYER);
  });

  it("refuses an account with a request, even a cancelled one", async () => {
    const id = await createPlayer();
    const { id: gameId } = await createGame(await createPlayer(), gameInput());
    await requestSpot(id, gameId);
    await db
      .update(participations)
      .set({ status: "cancelled", cancelledBy: "player" })
      .where(eq(participations.playerId, id));
    await db.update(games).set({ status: "cancelled" }).where(eq(games.id, gameId));
    await expect(
      script("set-account-type", [await emailOf(id), "venue", ...DETAILS, "--yes"]),
    ).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("1 request") });
    expect(await state(id)).toEqual(PLAYER);
  });

  it("refuses a venue account with a live listing, and allows it once removed", async () => {
    const id = await createOwner("Switched Sports");
    const venueId = await insertVenue(id);
    const email = await emailOf(id);
    await expect(script("set-account-type", [email, "player", "--yes"])).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("1 live venue"),
    });
    expect((await state(id)).type).toBe("venue");

    await script("remove-venue", [venueId, "--yes"]);
    await script("set-account-type", [email, "player", "--yes"]);
    expect((await state(id)).type).toBe("player");
  });

  it("refuses a venue without its details, an unknown type and an unknown email", async () => {
    const id = await createPlayer();
    const email = await emailOf(id);
    for (const [says, ...args] of [
      ["--business-name", email, "venue", "--yes"],
      ["--phone", email, "venue", "--business-name", "Switched Sports", "--yes"],
      ["player or venue", email, "admin", "--yes"],
      ["No account", "nobody-here@example.com", "player", "--yes"],
    ]) {
      await expect(script("set-account-type", args)).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining(says),
      });
    }
    expect(await state(id)).toEqual(PLAYER);
  });
});
