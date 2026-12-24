// src/lib/notifications/notify.ts
// The one way to tell someone about something. Call it inside the transaction of the change
// it is about, so that neither is saved without the other:
//
//   await notify(tx, { kind: "spot_approved", to: playerId, gameId, actorId });
//
// Who did it (`actorId`) is never told about it. The phones hear once the response is sent.
import "server-only";
import { after } from "next/server";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import { notifications } from "@/lib/db/schema";
import { deliverPushes } from "./deliver";
import { QUIET_KINDS, QUIET_WAIT_MS, type NotificationKind } from "./types";

type Queryable = Pick<typeof db, "insert" | "update">; // db, or a transaction

// One row for each person who did it. Every other kind has one row for each game.
const PER_ACTOR: readonly NotificationKind[] = ["spot_requested", "player_left"];

const keyOf = (kind: NotificationKind, gameId: string, actorId?: string) =>
  [kind, gameId, ...(PER_ACTOR.includes(kind) && actorId ? [actorId] : [])].join(":");

// The same thing again moves the row someone already has to the top, unread, so nothing piles
// up in a list.
export async function notify(
  tx: Queryable,
  n: {
    kind: NotificationKind;
    to: string | string[]; // profile ids; repeats and the actor are dropped
    gameId: string;
    actorId?: string;
    now?: Date;
  },
): Promise<void> {
  // sorted, so that two at once lock the rows they share in the same order
  const to = [...new Set([n.to].flat())].filter((id) => id !== n.actorId).sort();
  if (to.length === 0) return;
  const quiet = QUIET_KINDS.includes(n.kind);
  const { createdAt, readAt, pushedAt } = notifications;
  const saved = await tx
    .insert(notifications)
    .values(
      to.map((profileId) => ({
        id: newId(),
        profileId,
        kind: n.kind,
        gameId: n.gameId,
        actorId: n.actorId,
        key: keyOf(n.kind, n.gameId, n.actorId),
        createdAt: n.now ?? new Date(),
      })),
    )
    .onConflictDoUpdate({
      target: [notifications.profileId, notifications.key],
      set: {
        actorId: sql`excluded.actor_id`,
        // the wait counts from the first unread one, or a lively chat would never get to the phone
        createdAt: quiet
          ? sql`case when ${readAt} is null and ${pushedAt} is null then ${createdAt} else excluded.created_at end`
          : sql`excluded.created_at`,
        readAt: null,
        pushedAt: quiet ? sql`case when ${readAt} is null then ${pushedAt} end` : null,
      },
    })
    .returning({ pushedAt });
  if (saved.some((row) => row.pushedAt === null)) pushSoon(quiet ? QUIET_WAIT_MS : 0);
}

// For when someone deals with a thing without opening their list: an answered request, an
// opened chat. `actorId` as it was given to notify().
export async function markRead(
  tx: Queryable,
  n: { kind: NotificationKind; of: string; gameId: string; actorId?: string; now?: Date },
): Promise<void> {
  await tx
    .update(notifications)
    .set({ readAt: n.now ?? new Date() })
    .where(
      and(
        eq(notifications.profileId, n.of),
        eq(notifications.key, keyOf(n.kind, n.gameId, n.actorId)),
        isNull(notifications.readAt),
      ),
    );
}

// What the person themselves has seen: one they tapped, or their list as it was at `upTo`.
// `profileId` MUST come from the verified session.
export async function markSeen(
  profileId: string,
  seen: { id: string } | { upTo: Date },
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: now })
    .where(
      and(
        eq(notifications.profileId, profileId),
        "id" in seen ? eq(notifications.id, seen.id) : lte(notifications.createdAt, seen.upTo),
        isNull(notifications.readAt),
      ),
    );
}

// After the response, when the transaction is over. Outside a request (a test, a script)
// there is no after: the next request or the reminder job sends what is left.
export function pushSoon(waitMs = 0): void {
  try {
    after(async () => {
      if (waitMs > 0) await new Promise((done) => setTimeout(done, waitMs));
      await deliverPushes();
    });
  } catch {}
}
