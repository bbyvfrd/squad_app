// src/lib/push/web-push.ts
// The only module that knows the web-push package.
import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import type { PushSender } from "./types";

const TIMEOUT_MS = 10_000;

export const webPushSender: PushSender = {
  makeKeys: () => generateVAPIDKeys(),

  async send({ endpoint, p256dh, auth }, message, keys, ttl) {
    try {
      await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
        vapidDetails: keys,
        TTL: ttl,
        urgency: "high",
        timeout: TIMEOUT_MS,
      });
      return "sent";
    } catch (err) {
      const status = (err as { statusCode?: number } | null)?.statusCode;
      return status === 404 || status === 410 ? "gone" : "failed";
    }
  },
};
