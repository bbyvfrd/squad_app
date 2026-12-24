// src/lib/booking/time.ts
// Baku time (spec §8). Azerbaijan is UTC+4 with no DST since 2016, so a fixed offset
// converts form input exactly; display goes through Intl so it stays correct anyway.
import type { TimeOfDay } from "./types";

export const APP_TIME_ZONE = "Asia/Baku";
const BAKU_OFFSET = "+04:00";
const BAKU_OFFSET_MS = 4 * 3_600_000;
const DAY_MS = 24 * 3_600_000;

export function bakuLocalToIso(date: string, time: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new RangeError("Expected YYYY-MM-DD and HH:mm");
  }
  const d = new Date(`${date}T${time}:00${BAKU_OFFSET}`);
  // Date rolls 30 February or 24:00 over to the next day, so the instant has to read
  // back as the input.
  const exists =
    !Number.isNaN(d.getTime()) &&
    new Date(d.getTime() + BAKU_OFFSET_MS).toISOString().startsWith(`${date}T${time}`);
  if (!exists) throw new RangeError("Invalid date or time");
  return d.toISOString();
}

function parts(iso: string, opts: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIME_ZONE, ...opts });
  for (const p of fmt.formatToParts(new Date(iso))) out[p.type] = p.value;
  return out;
}

export function bakuToday(now: Date = new Date()): string {
  const p = parts(now.toISOString(), { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${p.year}-${p.month}-${p.day}`;
}

// The days the Games slider holds, today first.
export const SLIDER_DAYS = 14;
export function bakuDays(now: Date = new Date()): string[] {
  const today = Date.parse(bakuToday(now));
  return Array.from({ length: SLIDER_DAYS }, (_, i) =>
    new Date(today + i * DAY_MS).toISOString().slice(0, 10),
  );
}

// The Baku date a game played weekly is on next: the same weekday, one or more whole weeks
// after it started, and never today.
export function sameDayNextWeek(iso: string, now: Date = new Date()): string {
  const today = Date.parse(bakuToday(now));
  const played = Date.parse(bakuToday(new Date(iso)));
  const weeks = Math.max(1, Math.floor((today - played) / (7 * DAY_MS)) + 1);
  return new Date(played + weeks * 7 * DAY_MS).toISOString().slice(0, 10);
}

// The instants a Baku date starts and ends at, the end not included.
export function bakuDayBounds(day: string): { from: Date; to: Date } {
  const from = new Date(bakuLocalToIso(day, "00:00"));
  return { from, to: new Date(from.getTime() + DAY_MS) };
}

// The hours in Baku each time of day starts and ends at, the end not included. Night has the
// two ends of one date, before 6 and from 21.
export const TIME_HOURS: Record<TimeOfDay, { from: number; to: number }> = {
  morning: { from: 6, to: 12 },
  afternoon: { from: 12, to: 17 },
  evening: { from: 17, to: 21 },
  night: { from: 21, to: 6 },
};

// " 2027" when the date is not in the current Baku year, so a mistyped year shows. `now`
// is the server's render time, so the server and the browser print the same words.
function yearSuffix(iso: string, now: string): string {
  const year = (at: string) => parts(at, { year: "numeric" }).year;
  return year(iso) === year(now) ? "" : ` ${year(iso)}`;
}

export function formatDayShort(iso: string, now: string): string {
  const p = parts(iso, { weekday: "short", day: "numeric", month: "short" });
  return `${p.weekday} ${p.day} ${p.month}${yearSuffix(iso, now)}`;
}

export function formatDayLong(iso: string, now: string): string {
  const p = parts(iso, { weekday: "long", day: "numeric", month: "long" });
  return `${p.weekday}, ${p.day} ${p.month}${yearSuffix(iso, now)}`;
}

// A Baku date over the games of that day.
export function formatDayHeading(day: string, now: string): string {
  const at = bakuDays(new Date(now)).indexOf(day);
  if (at === 0) return "Today";
  if (at === 1) return "Tomorrow";
  return formatDayLong(bakuLocalToIso(day, "00:00"), now);
}

// "Sat", for a Baku date.
export function formatWeekday(day: string): string {
  return parts(bakuLocalToIso(day, "00:00"), { weekday: "short" }).weekday;
}

// "28 May 2026", for a date that can be long past.
export function formatDate(iso: string): string {
  const p = parts(iso, { day: "numeric", month: "short", year: "numeric" });
  return `${p.day} ${p.month} ${p.year}`;
}

export function formatTime(iso: string): string {
  const p = parts(iso, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${p.hour}:${p.minute}`;
}

export function formatTimeRange(startsAt: string, endsAt: string | null): string {
  return endsAt ? `${formatTime(startsAt)} to ${formatTime(endsAt)}` : formatTime(startsAt);
}

export function formatWhen(startsAt: string, endsAt: string | null, now: string): string {
  return `${formatDayShort(startsAt, now)} · ${formatTimeRange(startsAt, endsAt)}`;
}

// How long ago something happened. `now` is the server's render time, so the server and the
// browser print the same words. Under a day it counts the time passed; after that it goes by
// the Baku calendar.
export function formatAgo(at: string, now: string): string {
  const nowMs = Date.parse(now);
  const minutes = Math.floor((nowMs - Date.parse(at)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  const yesterday = bakuToday(new Date(nowMs - 24 * 3_600_000));
  if (bakuToday(new Date(at)) === yesterday) return "yesterday";
  return formatDayShort(at, now);
}

// When a request was made (Manage requests).
export const formatAsked = (requestedAt: string, now: string): string =>
  `Asked ${formatAgo(requestedAt, now)}`;
