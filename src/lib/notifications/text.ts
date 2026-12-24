// src/lib/notifications/text.ts
// The words of a notification, in the app's list and on the phone, and where a tap leads. Made
// from the game as it is now, so an old line never shows an old time. Pure.
import { formatDayShort, formatTime, formatWhen } from "@/lib/booking/time";
import type { NotificationKind } from "./types";

export type NotificationFacts = {
  kind: NotificationKind;
  gameId: string;
  gameTitle: string;
  startsAt: string; // ISO 8601
  endsAt: string | null;
  place: string | null;
  actor: string | null; // null once the account is gone
};

// `now` is only for the year, which shows when it is not the current one.
export function describe(
  n: NotificationFacts,
  now: string,
): { title: string; body: string; href: string } {
  const game = `/app/games/${n.gameId}`;
  const requests = `${game}/requests`;
  const who = n.actor ?? "A player";
  const which = `${n.gameTitle} · ${formatDayShort(n.startsAt, now)} · ${formatTime(n.startsAt)}`;
  const place = n.place ? ` · ${n.place}` : "";
  const when = `${formatWhen(n.startsAt, n.endsAt, now)}${place}`;
  switch (n.kind) {
    case "spot_requested":
      return { title: `${who} asked for a spot`, body: which, href: requests };
    case "spot_approved":
      return { title: "Your spot is confirmed", body: which, href: game };
    case "spot_declined":
      return { title: "Your request was declined", body: which, href: game };
    case "spot_removed":
      return { title: "You were removed from a game", body: which, href: game };
    case "player_left":
      return { title: `${who} left your game`, body: which, href: game };
    case "spot_opened":
      return {
        title: `${who} left, so a spot is free`,
        body: `${n.gameTitle} · Players are on the waitlist`,
        href: requests,
      };
    case "game_changed":
      return { title: `${n.gameTitle} has a new time or place`, body: `Now ${when}`, href: game };
    case "game_cancelled":
      return { title: "Game cancelled", body: which, href: game };
    case "reminder_day":
      return { title: `Coming up: ${n.gameTitle}`, body: when, href: game };
    case "reminder_soon":
      return {
        title: `${n.gameTitle} starts at ${formatTime(n.startsAt)}`,
        body: when,
        href: game,
      };
    case "chat_message":
      return {
        title: `New messages in ${n.gameTitle}`,
        body: n.actor ? `Latest from ${n.actor}` : which,
        href: `${game}/chat`,
      };
  }
}
