// Who may use a chat, and until when. Pure.
import type { GameSummary } from "@/lib/booking/types";
import { CLOSES_AFTER_HOURS } from "./types";

// The organizer and everyone with a confirmed spot, whatever became of the game.
export const inChat = ({ viewer }: Pick<GameSummary, "viewer">): boolean =>
  viewer.role === "organizer" || viewer.status === "approved";

// People still write after a game: who is late, who has the ball. A day later it is over.
export function isClosed(game: { startsAt: Date; endsAt: Date | null }, now: Date): boolean {
  const over = (game.endsAt ?? game.startsAt).getTime();
  return now.getTime() >= over + CLOSES_AFTER_HOURS * 3_600_000;
}
