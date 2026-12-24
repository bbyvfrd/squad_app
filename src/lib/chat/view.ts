// What the chat screen makes of the messages. Pure.
import { bakuToday, formatDayLong } from "@/lib/booking/time";
import type { ChatMessage } from "./types";

const DAY_MS = 24 * 3_600_000;
const RUN_MS = 5 * 60_000; // one person's messages this close together carry one name

// The messages on screen with new ones, or changed ones, put in their places. `above`: there
// are older messages that are not on screen, so a change to one of those is left out.
export function mergeMessages(
  shown: ChatMessage[],
  incoming: ChatMessage[],
  above: boolean,
): ChatMessage[] {
  if (incoming.length === 0) return shown;
  const byId = new Map(shown.map((m) => [m.id, m]));
  const first = above ? (shown[0]?.seq ?? 0) : 0;
  for (const m of incoming) if (m.seq >= first) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

export function dayLabel(iso: string, now: string): string {
  const day = bakuToday(new Date(iso));
  if (day === bakuToday(new Date(now))) return "Today";
  if (day === bakuToday(new Date(Date.parse(now) - DAY_MS))) return "Yesterday";
  return formatDayLong(iso, now);
}

export type Line = {
  message: ChatMessage;
  day: string | null; // the first of its day says which
  named: boolean; // the first of a run says whose
};

export function toLines(messages: ChatMessage[], now: string): Line[] {
  return messages.map((message, i) => {
    const before = messages[i - 1];
    const day = dayLabel(message.sentAt, now);
    const newDay = !before || dayLabel(before.sentAt, now) !== day;
    const sameRun =
      !newDay &&
      before.author.id === message.author.id &&
      Date.parse(message.sentAt) - Date.parse(before.sentAt) < RUN_MS;
    return { message, day: newDay ? day : null, named: !sameRun };
  });
}
