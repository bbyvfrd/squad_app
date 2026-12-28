// src/lib/booking/games.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq, inArray, TransactionRollbackError } from "drizzle-orm";

// bootstrap.ts and games.ts start with import "server-only"; stub it for the node env.
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { clientProfiles, games, participations, sports } from "@/lib/db/schema";
import { createUser, gameInput, hoursFromNow } from "./booking.fixtures";
import { BookingError } from "./errors";
import { cancelGame, createGame, updateGame } from "./games";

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

// Resolves once a second insert of the same game id is waiting on the first one's lock.
async function waitForBlockedGameInsert(): Promise<void> {
  const deadline = Date.now() + 3000; // under Vitest's 5 s, so this error is the one seen
  while (Date.now() < deadline) {
    const rows = await client`
      select 1 from pg_stat_activity
      where wait_event_type = 'Lock' and query ilike 'insert into "games"%'
    `;
    if (rows.length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("the racing insert never blocked on the primary key");
}

describe("createGame", () => {
  it("creates the game and the organizer's confirmed spot together", async () => {
    const org = await createUser("Organizer A");
    const { id } = await createGame(org, gameInput({ capacity: 6 }));

    const [g] = await db.select().from(games).where(eq(games.id, id));
    expect(g).toMatchObject({
      organizerId: org,
      capacity: 6,
      status: "open",
      title: "Test Pickup",
    });

    const rows = await db.select().from(participations).where(eq(participations.gameId, id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ playerId: org, status: "approved", cancelledBy: null });

    const [marker] = await db
      .select()
      .from(clientProfiles)
      .where(eq(clientProfiles.profileId, org));
    expect(marker?.profileId).toBe(org);
  });

  it("rejects a start in the past and an end before the start", async () => {
    const org = await createUser("Organizer B");
    expect(await codeOf(createGame(org, gameInput({ startsAt: hoursFromNow(-1) })))).toBe(
      "START_IN_PAST",
    );
    expect(
      await codeOf(
        createGame(org, gameInput({ startsAt: hoursFromNow(5), endsAt: hoursFromNow(4) })),
      ),
    ).toBe("END_BEFORE_START");
  });
});

it("stops an organizer who creates or edits without end", async () => {
  const org = await createUser("Org Busy");
  const tooMany = { code: "RATE_LIMITED", status: 429 };
  const { id } = await createGame(org, gameInput(), newId());
  for (let i = 1; i < 20; i++) await createGame(org, gameInput());
  await expect(createGame(org, gameInput())).rejects.toMatchObject(tooMany);
  expect(await createGame(org, gameInput(), id)).toEqual({ id, existing: true }); // only a retry

  for (let i = 0; i < 30; i++) await updateGame(org, id, { title: `Game ${i}` });
  await expect(updateGame(org, id, { title: "One more" })).rejects.toMatchObject(tooMany);
  await cancelGame(org, id); // always possible
});

describe("cancelGame", () => {
  it("lets the organizer cancel once", async () => {
    const org = await createUser("Organizer C");
    const { id } = await createGame(org, gameInput());
    await cancelGame(org, id);
    const [g] = await db.select({ status: games.status }).from(games).where(eq(games.id, id));
    expect(g?.status).toBe("cancelled");
    expect(await codeOf(cancelGame(org, id))).toBe("GAME_CANCELLED");
  });

  it("forbids anyone else and hides unknown games", async () => {
    const org = await createUser("Organizer D");
    const other = await createUser("Stranger D");
    const { id } = await createGame(org, gameInput());
    expect(await codeOf(cancelGame(other, id))).toBe("FORBIDDEN");
    expect(await codeOf(cancelGame(org, "0198f1b2-7c3a-7d4e-8f00-123456789abc"))).toBe("NOT_FOUND");
  });
});

describe("createGame with an idempotency key", () => {
  const spotsOf = (gameId: string) =>
    db.select().from(participations).where(eq(participations.gameId, gameId));
  const gamesOf = (...organizers: string[]) =>
    db.select({ id: games.id }).from(games).where(inArray(games.organizerId, organizers));

  it("uses the key as the game's id and replays it on the second call", async () => {
    const org = await createUser("Organizer K1");
    const key = newId();
    expect(await createGame(org, gameInput(), key)).toEqual({ id: key, existing: false });
    expect(await createGame(org, gameInput({ title: "Edited" }), key)).toEqual({
      id: key,
      existing: true,
    });
    expect(await gamesOf(org)).toHaveLength(1);
    expect(await spotsOf(key)).toHaveLength(1);
    const [g] = await db.select({ title: games.title }).from(games).where(eq(games.id, key));
    expect(g?.title).toBe("Test Pickup");
  });

  it("creates one game for two concurrent calls, and both get its id", async () => {
    const org = await createUser("Organizer K2");
    const key = newId();
    const both = await Promise.all([
      createGame(org, gameInput(), key),
      createGame(org, gameInput(), key),
    ]);
    expect(both.map((r) => r.id)).toEqual([key, key]);
    expect(both.map((r) => r.existing).sort()).toEqual([false, true]);
    expect(await gamesOf(org)).toHaveLength(1);
    expect(await spotsOf(key)).toHaveLength(1);
  });

  it("creates the game itself when the call it waited for rolls back", async () => {
    const org = await createUser("Organizer K7");
    const key = newId();
    const [sport] = await db.select({ id: sports.id }).from(sports).limit(1);
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let inserted!: () => void;
    const holding = new Promise<void>((resolve) => (inserted = resolve));
    const rolledBack = db
      .transaction(async (tx) => {
        await tx.insert(games).values({
          id: key,
          organizerId: org,
          sportId: sport!.id,
          title: "Never committed",
          startsAt: new Date(hoursFromNow(48)),
          capacity: 4,
        });
        inserted();
        await held;
        tx.rollback();
      })
      .catch((e: unknown) => e);
    let call: ReturnType<typeof createGame>;
    try {
      // a held transaction that fails before holding must say why, not time out
      await Promise.race([
        holding,
        rolledBack.then((e) => {
          throw e;
        }),
      ]);
      call = createGame(org, gameInput(), key);
      await waitForBlockedGameInsert();
    } finally {
      release();
    }
    expect(await rolledBack).toBeInstanceOf(TransactionRollbackError);
    expect(await call).toEqual({ id: key, existing: false });
    expect(await gamesOf(org)).toHaveLength(1);
    expect(await spotsOf(key)).toHaveLength(1);
  });

  it("refuses another organizer's key without saying anything about that game", async () => {
    const org = await createUser("Organizer K3");
    const other = await createUser("Stranger K3");
    const key = newId();
    await createGame(org, gameInput(), key);
    expect(await codeOf(createGame(other, gameInput(), key))).toBe("INVALID_INPUT");
    expect(await gamesOf(other)).toHaveLength(0);
    expect(await spotsOf(key)).toHaveLength(1);
  });

  it("replays after the start time has passed", async () => {
    const org = await createUser("Organizer K4");
    const key = newId();
    const input = gameInput({ startsAt: hoursFromNow(1) });
    await createGame(org, input, key);
    const later = new Date(hoursFromNow(2));
    expect(await createGame(org, input, key, later)).toEqual({ id: key, existing: true });
  });

  it("treats the key case insensitively, like the database", async () => {
    const org = await createUser("Organizer K5");
    const key = newId();
    await createGame(org, gameInput(), key.toUpperCase());
    expect(await createGame(org, gameInput(), key)).toEqual({ id: key, existing: true });
  });

  it("creates a new game each time without a key", async () => {
    const org = await createUser("Organizer K6");
    const a = await createGame(org, gameInput());
    const b = await createGame(org, gameInput());
    expect(a.id).not.toBe(b.id);
    expect([a.existing, b.existing]).toEqual([false, false]);
    expect(await gamesOf(org)).toHaveLength(2);
  });
});
