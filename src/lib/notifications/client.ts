// src/lib/notifications/client.ts
// Browser-safe notifications client: the only lib/notifications module, beside device.ts,
// that client components call. Never imports lib/db.
import { send } from "@/lib/api/client";
import type { SeenBody, SubscriptionBody } from "./schemas";

export const notificationsClient = {
  async markSeen(seen: SeenBody): Promise<void> {
    await send("PATCH", "/api/v1/me/notifications", seen, "notifications");
  },
  async pushKey(): Promise<string> {
    const { result } = await send<{ publicKey: string }>("PUT", "/api/v1/me/push-key", {}, "push");
    return result.publicKey;
  },
  async saveSubscription(subscription: SubscriptionBody): Promise<void> {
    await send("PUT", "/api/v1/me/push-subscription", subscription, "push");
  },
};
