// src/lib/notifications/reminders.ts
// Reminders before a game. A run finds what is due and saves it once: the key holds the start
// time, so running again changes nothing, and a game that moves is reminded of again.
import "server-only";
import { and, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { games, notifications, participations } from "@/lib/db/schema";
import { deliverPushes } from "./deliver";
import { pushSoon } from "./notify";
import { countUnread } from "./reads";
import type { NotificationKind } from "./types";

const KEEP_DAYS = 60;

// From how many hours before the start, down to how many.
const WINDOWS: { kind: NotificationKind; from: number; to: number }[] = [
  { kind: "reminder_day", from: 24, to: 2 },
  { kind: "reminder_soon", from: 2, to: 0 },
];

// For everyone with a confirmed spot, organizer included, or for one person. Someone who got
// their spot inside a window just heard about the game and is not reminded by it.
async function saveDue(now: Date, profileId?: string): Promise<number> {
  const at = sql`${now.toISOString()}::timestamptz`;
  let saved = 0;
  for (const { kind, from, to } of WINDOWS) {
    const rows = await db.execute(sql`
      insert into ${notifications} (id, profile_id, kind, game_id, key, created_at)
      select gen_random_uuid(), ${participations.playerId}, ${kind}, ${games.id},
             concat_ws(':', ${kind}::text, ${games.id}, extract(epoch from ${games.startsAt})::bigint),
             ${at}
      from ${games}
      join ${participations} on ${participations.gameId} = ${games.id}
        and ${participations.status} = 'approved'
      where ${games.status} = 'open' and ${games.deletedAt} is null
        and ${games.startsAt} > ${at} + make_interval(hours => ${to})
        and ${games.startsAt} <= ${at} + make_interval(hours => ${from})
        and ${participations.decidedAt} <= ${games.startsAt} - make_interval(hours => ${from})
        ${profileId ? sql`and ${participations.playerId} = ${profileId}` : sql``}
      on conflict do nothing
      returning id
    `);
    saved += rows.length;
  }
  return saved;
}

// The job behind POST /api/jobs/reminders. Safe to run at any time, twice, or at once.
export async function sendDueReminders(now: Date = new Date()): Promise<void> {
  await saveDue(now);
  await deliverPushes(now);
  await db
    .delete(notifications)
    .where(
      and(
        isNotNull(notifications.pushedAt),
        lt(notifications.createdAt, new Date(now.getTime() - KEEP_DAYS * 86_400_000)),
      ),
    );
}

// The same for one person as they open the app, so that their list is right even when the job
// is late or not running.
export async function remind(profileId: string, now: Date = new Date()): Promise<void> {
  if ((await saveDue(now, profileId)) > 0) pushSoon();
}

// For the bell: how many are unread, a reminder that is due just now included.
export async function countForBell(profileId: string): Promise<number> {
  await remind(profileId);
  return (await countUnread([profileId])).get(profileId) ?? 0;
}
