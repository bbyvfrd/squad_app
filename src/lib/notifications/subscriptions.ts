// src/lib/notifications/subscriptions.ts
// The browsers that get a person's notifications, and the key this server signs them with.
// `profileId` MUST come from the verified session.
import "server-only";
import { and, desc, eq, notInArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { pushKeys, pushSubscriptions } from "@/lib/db/schema";
import { push, type PushKeys, type PushTarget } from "@/lib/push";

const DEVICES_MAX = 10; // for each person; the oldest gives way

export async function getPushKeys(): Promise<PushKeys | null> {
  const [keys] = await db
    .select({
      publicKey: pushKeys.publicKey,
      privateKey: pushKeys.privateKey,
      subject: pushKeys.subject,
    })
    .from(pushKeys);
  return keys ?? null;
}

// What a browser needs to subscribe. The first call ever makes the key pair, and every
// browser is tied to it from then on. `origin` is this app's own address.
export async function ensurePublicKey(origin: string): Promise<string> {
  const saved = await getPushKeys();
  if (saved) return saved.publicKey;
  // a contact the push services ask for; they refuse a plain http address
  const subject = origin.replace(/^http:/, "https:");
  await db
    .insert(pushKeys)
    .values({ ...push.makeKeys(), subject })
    .onConflictDoNothing();
  return (await getPushKeys())!.publicKey; // the winner's, if two came at once
}

// A new password signs out every device, so none of them may go on showing what is new either.
// The one in hand sends its own again (renew in ./device.ts).
export async function removeSubscriptions(profileId: string): Promise<void> {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.profileId, profileId));
}

// A browser belongs to whoever used it last: signing in as someone else moves it.
export async function saveSubscription(
  profileId: string,
  { endpoint, p256dh, auth }: PushTarget,
  now: Date = new Date(),
): Promise<void> {
  await db
    .insert(pushSubscriptions)
    .values({ endpoint, profileId, p256dh, auth, createdAt: now })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { profileId, p256dh, auth, createdAt: now },
    });
  const newest = db
    .select({ endpoint: pushSubscriptions.endpoint })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.profileId, profileId))
    .orderBy(desc(pushSubscriptions.createdAt))
    .limit(DEVICES_MAX);
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.profileId, profileId),
        notInArray(pushSubscriptions.endpoint, newest),
      ),
    );
}
