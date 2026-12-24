// src/lib/notifications/types.ts
// What people are told about. Pure: safe in server and browser code.
import type { SportKey } from "@/lib/booking/types";

// To add one: a name here, its words in text.ts and its icon in
// components/notifications/notification-row.tsx. No migration.
export const NOTIFICATION_KINDS = [
  "spot_requested", // to the organizer: someone asked for a spot
  "spot_approved",
  "spot_declined",
  "spot_removed",
  "player_left", // to the organizer: a confirmed player gave up their spot
  "spot_opened", // to the organizer: a spot is free again and requests are waiting
  "game_changed", // a new time or place
  "game_cancelled",
  "reminder_day", // the day before
  "reminder_soon", // two hours before
  "chat_message",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  sport: SportKey;
  createdAt: string; // ISO 8601 UTC
  unread: boolean;
};

export const LIST_SIZE = 50;
