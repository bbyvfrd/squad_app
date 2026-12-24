// src/lib/map/map-reads.integration.test.ts
// The exact spot of venues and games in the database, and the reads behind the map views.
import { afterAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { sql } from "drizzle-orm";
import { createUser, gameInput } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { getGameDetail, getGameInvite, listOpenGamesOnMap } from "@/lib/booking/reads";
import { client, db } from "@/lib/db/client";
import { getVenue, listVenues, listVenuesOnMap } from "@/lib/venues/reads";
import { createOwner, venueInput } from "@/lib/venues/venues.fixtures";
import { createVenue, removeVenue, updateVenue } from "@/lib/venues/writes";

afterAll(async () => {
  await client.end();
});

const SPOT = { lat: 40.3557, lng: 49.8352 };
const MOVED = { lat: 40.4, lng: 49.9 };

describe("a venue's spot", () => {
  it("is saved, changed and cleared with the listing", async () => {
    const owner = await createOwner();
    const { id } = await createVenue(owner, venueInput({ point: SPOT }));
    expect((await getVenue(id)).point).toEqual(SPOT);
    await updateVenue(owner, id, venueInput({ point: MOVED }));
    expect((await getVenue(id)).point).toEqual(MOVED);
    await updateVenue(owner, id, venueInput({ point: null }));
    expect((await getVenue(id)).point).toBeNull();
  });
  it("is never half a spot", async () => {
    const owner = await createOwner();
    const { id } = await createVenue(owner, venueInput());
    await expect(db.execute(sql`update venues set lat = 40 where id = ${id}`)).rejects.toThrow();
  });
});

describe("a game's spot", () => {
  it("is the typed place's own", async () => {
    const user = await createUser("Org");
    const { id } = await createGame(user, gameInput({ point: SPOT }));
    expect((await getGameDetail(user, id)).point).toEqual(SPOT);
  });
  it("is the venue's current one, and the saved one once the listing is gone", async () => {
    const [user, owner] = await Promise.all([createUser("Org"), createOwner()]);
    const { id: venueId } = await createVenue(owner, venueInput({ point: SPOT }));
    const { id } = await createGame(user, gameInput({ venueId, locationText: null }));
    await updateVenue(owner, venueId, venueInput({ point: MOVED }));
    expect((await getGameDetail(user, id)).point).toEqual(MOVED);
    await removeVenue(owner, venueId);
    expect((await getGameDetail(user, id)).point).toEqual(SPOT);
  });
  it("is not on the public invite page", async () => {
    const user = await createUser("Org");
    const { id } = await createGame(user, gameInput({ point: SPOT }));
    expect(JSON.stringify(await getGameInvite(id))).not.toContain(String(SPOT.lat));
  });
});

describe("the map reads", () => {
  it("list the venues that have a spot, with the list's filters", async () => {
    const owner = await createOwner();
    const q = `Map ${owner.slice(-12)}`;
    const add = (name: string, over: object) =>
      createVenue(owner, venueInput({ name: `${q} ${name}`, ...over }));
    const { id: far } = await add("B", { point: MOVED, city: "ganja" });
    const { id: near } = await add("A", { point: SPOT });
    await add("C", { point: null });
    const ids = async (over: object) =>
      (await listVenuesOnMap({ q, ...over })).map((v) => [v.id, v.point]);
    expect(await ids({})).toEqual([
      [near, SPOT],
      [far, MOVED],
    ]);
    expect(await ids({ city: "ganja" })).toEqual([[far, MOVED]]);
    expect((await listVenues({ q })).items).toHaveLength(3);
  });

  it("list the open games whose spot is known, soonest first", async () => {
    const [user, owner] = await Promise.all([createUser("Org"), createOwner()]);
    const q = `Map ${user.slice(-12)}`;
    const input = (hours: number, over: object) =>
      gameInput({
        title: q,
        startsAt: new Date(Date.now() + hours * 3_600_000).toISOString(),
        ...over,
      });
    const { id: pinned } = await createVenue(owner, venueInput({ point: SPOT }));
    const { id: plain } = await createVenue(owner, venueInput());
    const { id: late } = await createGame(user, input(72, { point: MOVED }));
    const { id: soon } = await createGame(user, input(24, { venueId: pinned, locationText: null }));
    await createGame(user, input(30, { venueId: plain, locationText: null }));
    await createGame(user, input(30, { locationText: "Somewhere" }));
    const seen = await listOpenGamesOnMap(user, { q });
    expect(seen.map((g) => [g.id, g.point])).toEqual([
      [soon, SPOT],
      [late, MOVED],
    ]);
  });
});
