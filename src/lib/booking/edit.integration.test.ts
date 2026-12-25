// src/lib/booking/edit.integration.test.ts
// Editing a game (edit and waitlist spec).
import { afterAll, describe, expect, it, vi } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { notifications, venues } from "@/lib/db/schema";
import type { NotificationKind } from "@/lib/notifications/types";
import { createOwner, insertVenue } from "@/lib/venues/venues.fixtures";
import { createUser, gameInput, hoursFromNow } from "./booking.fixtures";
import { BookingError } from "./errors";
import { cancelGame, createGame, updateGame } from "./games";
import {
  actOnParticipation,
  listRequestsForOrganizer,
  markChangeSeen,
  requestSpot,
} from "./participations";
import { getGameDetail } from "./reads";

afterAll(async () => {
  await client.end();
});

async function codeOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof BookingError ? e.code : String(e);
  }
}

const YARD = {
  locationText: "School yard",
  city: "ganja",
  point: null,
  googlePlace: null,
  venueId: null,
};

async function setup(over: Parameters<typeof gameInput>[0] = {}) {
  const org = await createUser("Editing Organizer");
  const { id: gameId } = await createGame(org, gameInput(over));
  return { org, gameId };
}
async function join(gameId: string, org?: string) {
  const player = await createUser("Joined P");
  const { id } = await requestSpot(player, gameId);
  if (org) await actOnParticipation(org, id, "approve");
  return { player, id };
}
// Who has an unread notification of this kind about the game.
async function toldAbout(gameId: string, kind: NotificationKind): Promise<string[]> {
  const rows = await db
    .select({ id: notifications.profileId })
    .from(notifications)
    .where(
      and(
        eq(notifications.gameId, gameId),
        eq(notifications.kind, kind),
        isNull(notifications.readAt),
      ),
    );
  return rows.map((r) => r.id).sort();
}
const changeFor = async (viewer: string, gameId: string) =>
  (await getGameDetail(viewer, gameId)).viewer.change;

describe("updateGame", () => {
  it("changes what it is given and keeps the rest", async () => {
    const { org, gameId } = await setup({ notes: "Bring water", skillLevel: "amateur" });
    const before = await getGameDetail(org, gameId);
    await updateGame(org, gameId, { title: "New name", capacity: 8 });
    expect(await getGameDetail(org, gameId)).toEqual({
      ...before,
      title: "New name",
      capacity: 8,
      spotsLeft: 7,
    });
    await updateGame(org, gameId, { notes: null, skillLevel: null });
    expect(await getGameDetail(org, gameId)).toMatchObject({
      title: "New name",
      notes: null,
      skillLevel: null,
    });
  });

  it("is for the organizer of a game that is on and has not started", async () => {
    const { org, gameId } = await setup();
    const stranger = await createUser("Stranger");
    expect(await codeOf(updateGame(stranger, gameId, { title: "Mine" }))).toBe("FORBIDDEN");
    const afterStart = new Date(Date.now() + 49 * 3_600_000);
    expect(await codeOf(updateGame(org, gameId, { title: "Late" }, afterStart))).toBe(
      "GAME_STARTED",
    );
    await cancelGame(org, gameId);
    expect(await codeOf(updateGame(org, gameId, { title: "Off" }))).toBe("GAME_CANCELLED");
  });

  it("checks a new time against the one that stays", async () => {
    const { org, gameId } = await setup({ endsAt: hoursFromNow(50) });
    expect(await codeOf(updateGame(org, gameId, { startsAt: hoursFromNow(-1) }))).toBe(
      "START_IN_PAST",
    );
    expect(await codeOf(updateGame(org, gameId, { startsAt: hoursFromNow(51) }))).toBe(
      "END_BEFORE_START",
    );
    expect(await codeOf(updateGame(org, gameId, { endsAt: hoursFromNow(47) }))).toBe(
      "END_BEFORE_START",
    );
  });

  it("refuses fewer spots than confirmed players, and more spots end the waitlist", async () => {
    const { org, gameId } = await setup({ capacity: 3 });
    await join(gameId, org);
    await join(gameId, org);
    const { player } = await join(gameId);
    expect(await codeOf(updateGame(org, gameId, { capacity: 2 }))).toBe("SPOTS_TAKEN");
    expect((await getGameDetail(player, gameId)).waitlist).toEqual({ count: 1, position: 1 });
    await updateGame(org, gameId, { capacity: 4 });
    const opened = await getGameDetail(player, gameId);
    expect(opened).toMatchObject({ status: "open", spotsLeft: 1, waitlist: null });
    expect(opened.viewer.status).toBe("requested"); // the organizer still approves
  });

  it("moves between a listed venue and a typed place, leaving nothing behind", async () => {
    const { org, gameId } = await setup();
    const venueId = await insertVenue(await createOwner());
    await updateGame(org, gameId, {
      place: { locationText: null, city: null, point: null, googlePlace: null, venueId },
    });
    const listed = await getGameDetail(org, gameId);
    expect(listed.venue?.id).toBe(venueId);
    expect(listed.city?.key).toBe("baku");
    await updateGame(org, gameId, { place: YARD });
    expect(await getGameDetail(org, gameId)).toMatchObject({
      venue: null,
      locationText: "School yard",
      city: { key: "ganja" },
    });
  });

  it("refuses a removed venue, but keeps the one the game already has", async () => {
    const venueId = await insertVenue(await createOwner());
    const { org, gameId } = await setup({ venueId, locationText: null });
    await db.update(venues).set({ deletedAt: new Date() }).where(eq(venues.id, venueId));
    const place = { locationText: null, city: null, point: null, googlePlace: null, venueId };
    expect(await codeOf(updateGame(org, gameId, { place }))).toBe("VENUE_GONE");
    await updateGame(org, gameId, { title: "Same place" });
    expect((await getGameDetail(org, gameId)).locationText).toBe(
      "Sahil Park, 12 Shore Street, Sabail",
    );
  });
});

describe("a change of time or place", () => {
  it("keeps everyone's spot and shows them what they knew", async () => {
    const startsAt = hoursFromNow(48);
    const { org, gameId } = await setup({ startsAt });
    const confirmed = await join(gameId, org);
    const pending = await join(gameId);
    const now = new Date();
    await updateGame(org, gameId, { startsAt: hoursFromNow(72) }, now);
    const known = { startsAt, endsAt: null, place: "Sahil Park", at: now.toISOString() };
    for (const { player } of [confirmed, pending]) {
      expect(await changeFor(player, gameId)).toEqual(known);
    }
    expect((await getGameDetail(confirmed.player, gameId)).viewer.status).toBe("approved");
    expect(await changeFor(org, gameId)).toBeNull();
    expect(await toldAbout(gameId, "game_changed")).toEqual(
      [confirmed.player, pending.player].sort(),
    );
    const rows = await listRequestsForOrganizer(org, gameId);
    expect(rows.map((r) => r.changeUnseen).sort()).toEqual([false, true, true]);
  });

  it("says nothing about the rest, or to someone who joined later", async () => {
    const { org, gameId } = await setup({ capacity: 6 });
    const { player } = await join(gameId, org);
    await updateGame(org, gameId, { title: "Renamed", capacity: 5, notes: "Bibs" });
    expect(await changeFor(player, gameId)).toBeNull();
    expect(await toldAbout(gameId, "game_changed")).toEqual([]);
    await updateGame(org, gameId, { place: YARD });
    const later = await join(gameId);
    expect(await changeFor(later.player, gameId)).toBeNull();
  });

  it("remembers the first of several changes, and forgets it after a change back", async () => {
    const startsAt = hoursFromNow(48);
    const { org, gameId } = await setup({ startsAt });
    const { player } = await join(gameId, org);
    const later = new Date(Date.now() + 1000);
    await updateGame(org, gameId, { startsAt: hoursFromNow(72) });
    await updateGame(org, gameId, { place: YARD }, later);
    expect(await changeFor(player, gameId)).toEqual({
      startsAt,
      endsAt: null,
      place: "Sahil Park",
      at: later.toISOString(),
    });
    await updateGame(org, gameId, {
      startsAt,
      place: {
        locationText: "Sahil Park",
        city: null,
        point: null,
        googlePlace: null,
        venueId: null,
      },
    });
    expect(await changeFor(player, gameId)).toBeNull();
  });

  it("is seen by the player alone, and only the change they looked at", async () => {
    const { org, gameId } = await setup();
    const { player, id } = await join(gameId, org);
    await updateGame(org, gameId, { startsAt: hoursFromNow(72) });
    const first = (await changeFor(player, gameId))!;
    const later = new Date(Date.now() + 1000);
    await updateGame(org, gameId, { place: YARD }, later);

    await markChangeSeen(player, id, first.at); // they were still reading the first one
    expect((await changeFor(player, gameId))?.at).toBe(later.toISOString());
    expect(await codeOf(markChangeSeen(org, id, later.toISOString()))).toBe("FORBIDDEN");
    expect(await toldAbout(gameId, "game_changed")).toEqual([player]);
    expect(await markChangeSeen(player, id, later.toISOString())).toMatchObject({
      status: "approved",
    });
    expect(await toldAbout(gameId, "game_changed")).toEqual([]); // read
    expect(await changeFor(player, gameId)).toBeNull();
  });

  it("is gone once the player leaves, also after they ask again", async () => {
    const { org, gameId } = await setup();
    const { player, id } = await join(gameId, org);
    await updateGame(org, gameId, { startsAt: hoursFromNow(72) });
    await actOnParticipation(player, id, "cancel");
    expect(await changeFor(player, gameId)).toBeNull();
    await requestSpot(player, gameId);
    expect(await changeFor(player, gameId)).toBeNull();
  });
});
