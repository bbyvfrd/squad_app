// Who may use a chat, and until when. Pure.
import type { GameSummary } from "@/lib/booking/types";
import { CLOSES_AFTER_HOURS } from "./types";

// The organizer and everyone with a confirmed spot, whatever became of the game.
export const inChat = ({ viewer }: Pick<GameSummary, "viewer">): boolean =>
  viewer.role === "organizer" || viewer.status === "approved";

// People still write after a game: who is late, who has the ball. A day later it is over.
type Times = { startsAt: Date; endsAt: Date | null };
export const closesAt = ({ startsAt, endsAt }: Times): Date =>
  new Date((endsAt ?? startsAt).getTime() + CLOSES_AFTER_HOURS * 3_600_000);
export const isClosed = (game: Times, now: Date): boolean => now >= closesAt(game);
