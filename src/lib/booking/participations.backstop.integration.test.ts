// src/lib/booking/participations.backstop.integration.test.ts
// With the game row locked, a racing insert can never reach uq_participation: the foreign
// key check inside it takes a KEY SHARE lock on the game row, which waits behind
// lockGameFacts' FOR UPDATE. So the 23505 -> ALREADY_REQUESTED mapping is a backstop that
// only fires if a path skips the lock. Stub the lock out to prove the backstop works.
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));
vi.mock("./facts", async () => {
  const { games } = await import("@/lib/db/schema");
  const { eq } = await import("drizzle-orm");
  return {
    // Same facts as the real lockGameFacts, read without FOR UPDATE.
    lockGameFacts: async (tx: typeof import("@/lib/db/client").db, gameId: string) => {
      const [g] = await tx
        .select({
          organizerId: games.organizerId,
          status: games.status,
          startsAt: games.startsAt,
          capacity: games.capacity,
          sportId: games.sportId,
        })
        .from(games)
        .where(eq(games.id, gameId));
      return { ...g, confirmedCount: 0 };
    },
  };
});

import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { participations } from "@/lib/db/schema";
import { createUser, gameInput } from "./booking.fixtures";
import { BookingError } from "./errors";
import { createGame } from "./games";
import { requestSpot } from "./participations";

afterAll(async () => {
  await client.end();
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForBlockedParticipationInsert(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const rows = await client`
      select 1 from pg_stat_activity
      where wait_event_type = 'Lock' and query ilike 'insert into "participations"%'
    `;
    if (rows.length > 0) return;
    await sleep(50);
  }
  throw new Error("the racing insert never blocked on the unique index");
}

describe("uq_participation backstop", () => {
  it("maps a unique violation from a racing insert to ALREADY_REQUESTED", async () => {
    const org = await createUser("Org B");
    const { id: gameId } = await createGame(org, gameInput());
    const player = await createUser("Raced P");

    // Another transaction inserted this player's row and has not committed. The request
    // sees no existing row, inserts, and blocks on the unique index until that commits.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let inserted!: () => void;
    const hasInserted = new Promise<void>((resolve) => (inserted = resolve));
    const holder = db.transaction(async (tx) => {
      await tx
        .insert(participations)
        .values({ id: newId(), gameId, playerId: player, status: "requested" });
      inserted();
      await gate;
    });
    await Promise.race([hasInserted, holder]);

    const racing = requestSpot(player, gameId);
    await waitForBlockedParticipationInsert();
    release();
    await holder;

    const error = await racing.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BookingError);
    expect((error as BookingError).code).toBe("ALREADY_REQUESTED");
    const rows = await db.select().from(participations).where(eq(participations.playerId, player));
    expect(rows).toHaveLength(1);
  });
});
