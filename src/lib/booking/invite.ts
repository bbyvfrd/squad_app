// src/lib/booking/invite.ts
// The invite link of a game (invite link spec): its address and its words. Pure.
import { sportLabel } from "@/lib/ui/mappings";
import { formatDayLong, formatTimeRange, formatWhen } from "./time";
import type { GameInvite, GameSummary } from "./types";
import { placeLine } from "./view";

export const invitePath = (gameId: string): string => `/g/${gameId}`;

type Shared = Pick<
  GameSummary,
  "sport" | "title" | "startsAt" | "endsAt" | "locationText" | "venue" | "city"
>;

// The message a player sends with the link. The link itself goes last, on its own line.
export function inviteText(game: Shared, now: string): string {
  return [
    `${game.title} · ${sportLabel(game.sport)}`,
    formatWhen(game.startsAt, game.endsAt, now),
    placeLine(game),
    "Request a spot on SQUAD:",
  ]
    .filter(Boolean)
    .join("\n");
}

// The line under the title in a link preview. No spot count: chat apps keep a preview for
// days, and a count would be wrong by then.
export function inviteSummary(game: Shared, now: string): string {
  const when = `${formatDayLong(game.startsAt, now)}, ${formatTimeRange(game.startsAt, game.endsAt)}`;
  return [sportLabel(game.sport), when, placeLine(game)].filter(Boolean).join(" · ");
}

export type InviteState = "open" | "full" | "cancelled" | "started";
export function inviteState(game: Pick<GameInvite, "status" | "started">): InviteState {
  if (game.status === "cancelled") return "cancelled";
  return game.started ? "started" : game.status;
}
