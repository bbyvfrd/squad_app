// src/lib/booking/view.ts
// UI derivations shared by every core loop screen (spec §4 viewer states). Pure.
import { foldSearch } from "@/lib/search/fold";
import type { GameDetail, GameSummary } from "./types";

export type DetailState =
  | "request"
  | "pending"
  | "waitlisted"
  | "confirmed"
  | "declined"
  | "cancelledByYou"
  | "removed"
  | "full"
  | "gameCancelled"
  | "started"
  | "orgActive"
  | "orgCancelled"
  | "orgStarted";

export function detailState(g: Pick<GameDetail, "status" | "started" | "viewer">): DetailState {
  if (g.viewer.role === "organizer") {
    if (g.status === "cancelled") return "orgCancelled";
    return g.started ? "orgStarted" : "orgActive";
  }
  if (g.status === "cancelled") return "gameCancelled";
  if (g.started) return "started";
  switch (g.viewer.status) {
    case "requested":
      return g.status === "full" ? "waitlisted" : "pending";
    case "approved":
      return "confirmed";
    case "declined":
      return "declined";
    case "cancelled":
      if (g.viewer.cancelledBy === "organizer") return "removed";
      return g.status === "full" ? "full" : "cancelledByYou";
    default:
      return g.status === "full" ? "full" : "request";
  }
}

export type ViewerBadgeKey =
  | "hosting"
  | "pending"
  | "waitlisted"
  | "confirmed"
  | "declined"
  | "cancelled"
  | "removed";

export function viewerBadge({
  viewer: v,
  status,
}: Pick<GameSummary, "viewer" | "status">): ViewerBadgeKey | null {
  if (v.role === "organizer") return "hosting";
  switch (v.status) {
    case "requested":
      return status === "full" ? "waitlisted" : "pending";
    case "approved":
      return "confirmed";
    case "declined":
      return "declined";
    case "cancelled":
      return v.cancelledBy === "organizer" ? "removed" : "cancelled";
    default:
      return null;
  }
}

// Whether the viewer has yet to see a new time or place. Not worth saying once a game is off
// or under way.
export function hasUnseenChange(g: Pick<GameSummary, "viewer" | "status" | "started">): boolean {
  return g.viewer.change !== null && g.status !== "cancelled" && !g.started;
}

// How many players a host has waiting. In a full game the pending requests are the waitlist.
export function waitingCount(g: Pick<GameSummary, "status" | "pendingCount">): string {
  return `${g.pendingCount ?? 0} ${g.status === "full" ? "on the waitlist" : "pending"}`;
}

// What a host reads when nothing is waiting. The organizer is one of the confirmed, so
// past one, someone did ask.
export function nothingPending(g: Pick<GameSummary, "confirmedCount">): string {
  return g.confirmedCount > 1 ? "No pending requests" : "No requests yet";
}

const DAY_MS = 24 * 3_600_000;

// What a game that has started says about itself. "Has started" reads wrong a week later, so
// once it has ended it is over. Without an end time, that is a day after the start.
export function startedTitle(g: Pick<GameSummary, "startsAt" | "endsAt">, now: string): string {
  const end = g.endsAt ? Date.parse(g.endsAt) : Date.parse(g.startsAt) + DAY_MS;
  return Date.parse(now) >= end ? "This game is over" : "This game has started";
}

// A game's place on one line. A listed venue's address says enough; a typed or saved place
// gets its city, unless the organizer typed that too.
export function placeLine(g: Pick<GameSummary, "locationText" | "venue" | "city">): string | null {
  if (!g.locationText || g.venue || !g.city) return g.locationText;
  const typedToo = foldSearch(g.locationText).endsWith(foldSearch(g.city.name));
  return typedToo ? g.locationText : `${g.locationText}, ${g.city.name}`;
}
