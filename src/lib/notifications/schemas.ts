// src/lib/notifications/schemas.ts
// Request validation at the /api/v1 boundary. Pure.
import { z } from "zod";
import { idSchema } from "@/lib/booking/schemas";

// One notification, or the list as it was at a moment.
export const seenSchema = z.union([
  z.strictObject({ id: idSchema }),
  z.strictObject({ upTo: z.iso.datetime({ offset: true }).transform((v) => new Date(v)) }),
]);
export type SeenBody = z.input<typeof seenSchema>;

// The push services of the browsers there are. The server sends to this address, so any
// other one would let a caller point it at whatever they like.
const PUSH_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge on Android, Samsung Internet, Opera
  ".push.services.mozilla.com",
  ".push.apple.com",
  ".notify.windows.com", // Edge on Windows
];

function isPushService(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, host, username, password } = new URL(endpoint);
  if (protocol !== "https:" || username || password) return false;
  // `host` keeps a port that isn't the usual one, so one never matches
  return PUSH_HOSTS.some((h) => (h.startsWith(".") ? host.endsWith(h) : host === h));
}

const base64url = z.string().regex(/^[A-Za-z0-9_-]{16,200}={0,2}$/);

// What a browser's PushSubscription.toJSON() holds. It also has an expirationTime, always
// null in practice.
export const subscriptionSchema = z
  .object({
    endpoint: z.string().max(1000).refine(isPushService),
    keys: z.object({ p256dh: base64url, auth: base64url }),
  })
  .transform(({ endpoint, keys }) => ({ endpoint, ...keys }));
export type SubscriptionBody = z.input<typeof subscriptionSchema>;
