// src/lib/booking/view.ts
// UI derivations shared by every core loop screen (spec §4 viewer states). Pure.
import { foldSearch } from "@/lib/venues/search";
import type { GameDetail, GameSummary, Viewer } from "./types";

export type DetailState =
  | "request"
  | "pending"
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
      return "pending";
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
  | "confirmed"
  | "declined"
  | "cancelled"
  | "removed";

export function viewerBadge(v: Viewer): ViewerBadgeKey | null {
  if (v.role === "organizer") return "hosting";
  switch (v.status) {
    case "requested":
      return "pending";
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

// What a host reads when nothing is waiting. The organizer is one of the confirmed, so
// past one, someone did ask.
export function nothingPending(g: Pick<GameSummary, "confirmedCount">): string {
  return g.confirmedCount > 1 ? "No pending requests." : "No requests yet";
}

// A game's place on one line. A listed venue's address says enough; a typed or saved place
// gets its city, unless the organizer typed that too.
export function placeLine(g: Pick<GameSummary, "locationText" | "venue" | "city">): string | null {
  if (!g.locationText || g.venue || !g.city) return g.locationText;
  const typedToo = foldSearch(g.locationText).endsWith(foldSearch(g.city.name));
  return typedToo ? g.locationText : `${g.locationText}, ${g.city.name}`;
}
