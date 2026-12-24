// src/lib/push/types.ts
// The seam for notifications on a phone or computer. Browsers get theirs through Web Push,
// an open standard with no account to open: each browser's maker runs the service.

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type PushKeys = { publicKey: string; privateKey: string; subject: string };

// What public/sw.js shows.
export type PushMessage = { id: string; title: string; body: string; url: string; unread: number };

// "gone": the browser took its permission back, so the target is of no more use.
export type PushResult = "sent" | "gone" | "failed";

export interface PushSender {
  makeKeys(): Omit<PushKeys, "subject">;
  // `ttl`: the seconds it may wait for a phone that is off. Never throws.
  send(to: PushTarget, message: PushMessage, keys: PushKeys, ttl: number): Promise<PushResult>;
}
