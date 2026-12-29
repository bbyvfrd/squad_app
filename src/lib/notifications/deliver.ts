// src/lib/notifications/deliver.ts
// Sends what is in the lists to the phones that asked for it. notify() only saves a row; this
// runs after the response, and again with every reminder run for what was left behind.
import "server-only";
import { and, asc, inArray, isNull, lte, notInArray, or } from "drizzle-orm";
import { closesAt } from "@/lib/chat/rules";
import { db } from "@/lib/db/client";
import { notifications, pushSubscriptions } from "@/lib/db/schema";
import { push } from "@/lib/push";
import { countUnread, readItems } from "./reads";
import { getPushKeys } from "./subscriptions";
import { QUIET_KINDS, QUIET_WAIT_MS } from "./types";

const BATCH = 100;
const AT_ONCE = 20;
const HOUR_MS = 3_600_000;
const DAY_S = 24 * 3600;

export async function deliverPushes(now: Date = new Date()): Promise<void> {
  // Claimed before sending: of two runs at once each row goes to one, and a crash loses a
  // buzz where it would otherwise repeat one.
  const waiting = db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        isNull(notifications.pushedAt),
        or(
          notInArray(notifications.kind, [...QUIET_KINDS]),
          lte(notifications.createdAt, new Date(now.getTime() - QUIET_WAIT_MS)),
        ),
      ),
    )
    .orderBy(asc(notifications.createdAt))
    .limit(BATCH)
    .for("update", { skipLocked: true });
  for (;;) {
    const claimed = await db
      .update(notifications)
      .set({ pushedAt: now })
      .where(inArray(notifications.id, waiting))
      .returning({ id: notifications.id });
    if (claimed.length > 0)
      await send(
        claimed.map((r) => r.id),
        now,
      );
    if (claimed.length < BATCH) return;
  }
}

async function send(ids: string[], now: Date): Promise<void> {
  const items = (await readItems(inArray(notifications.id, ids), ids.length, now)).filter(
    // read already, or left behind so long ago that it is no longer news
    (i) => i.unread && now.getTime() - Date.parse(i.createdAt) < HOUR_MS,
  );
  const people = [...new Set(items.map((i) => i.profileId))];
  if (people.length === 0) return;
  const targets = await db
    .select()
    .from(pushSubscriptions)
    .where(inArray(pushSubscriptions.profileId, people));
  if (targets.length === 0) return;
  const [keys, unread] = await Promise.all([getPushKeys(), countUnread(people)]);
  if (!keys) return;

  const jobs = items.flatMap((item) =>
    targets.filter((t) => t.profileId === item.profileId).map((target) => ({ item, target })),
  );
  const gone = new Set<string>();
  for (let i = 0; i < jobs.length; i += AT_ONCE) {
    await Promise.all(
      jobs.slice(i, i + AT_ONCE).map(async ({ item, target }) => {
        const message = {
          id: item.id,
          title: item.title,
          body: item.body,
          url: item.href,
          unread: unread.get(item.profileId) ?? 1,
        };
        // a phone that was off hears nothing of a game that has started, or of a closed chat
        const until = item.kind === "chat_message" ? closesAt(item) : item.startsAt;
        const left = Math.floor((until.getTime() - now.getTime()) / 1000);
        const ttl = Math.min(DAY_S, Math.max(60, left));
        if ((await push.send(target, message, keys, ttl)) === "gone") gone.add(target.endpoint);
      }),
    );
  }
  if (gone.size > 0) {
    await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, [...gone]));
  }
}
