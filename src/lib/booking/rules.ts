// src/lib/booking/rules.ts
// The core loop state machine (spec §4) as pure guards. Repository functions load the
// facts inside a locked transaction, call these, then write. First failing guard wins.
import { BookingError } from "./errors";
import type { Actor, GameDisplayStatus, ParticipationAction, ParticipationStatus } from "./types";

export type GameFacts = {
  organizerId: string;
  status: "open" | "cancelled";
  startsAt: Date;
  capacity: number;
  confirmedCount: number;
};

export type ParticipationFacts = {
  playerId: string;
  status: ParticipationStatus;
  cancelledBy: Actor | null;
};

export function displayStatus(
  g: Pick<GameFacts, "status" | "capacity" | "confirmedCount">,
): GameDisplayStatus {
  if (g.status === "cancelled") return "cancelled";
  return g.confirmedCount >= g.capacity ? "full" : "open";
}

export function spotsLeft(g: Pick<GameFacts, "capacity" | "confirmedCount">): number {
  return Math.max(0, g.capacity - g.confirmedCount);
}

// In a game: with a spot, or waiting for the answer. Only then a game stays in sight of someone
// who is kept apart from its organizer (lib/safety/blocked.ts).
export const isIn = (status: ParticipationStatus | null): boolean =>
  status === "approved" || status === "requested";

export function hasStarted(startsAt: Date, now: Date): boolean {
  return now.getTime() >= startsAt.getTime();
}

function assertActive(game: GameFacts, now: Date): void {
  if (game.status === "cancelled") throw new BookingError("GAME_CANCELLED");
  if (hasStarted(game.startsAt, now)) throw new BookingError("GAME_STARTED");
}

// A full game takes requests too: they are its waitlist.
export function checkRequest(
  game: GameFacts,
  existing: ParticipationFacts | null,
  userId: string,
  now: Date,
): void {
  if (game.organizerId === userId) throw new BookingError("OWN_GAME");
  assertActive(game, now);
  if (existing) {
    if (existing.status === "requested" || existing.status === "approved") {
      throw new BookingError("ALREADY_REQUESTED");
    }
    if (existing.status === "declined" || existing.cancelledBy === "organizer") {
      throw new BookingError("REQUEST_CLOSED");
    }
  }
}

export function checkAction(
  action: ParticipationAction,
  game: GameFacts,
  p: ParticipationFacts,
  actorId: string,
  now: Date,
): { status: ParticipationStatus; cancelledBy: Actor | null } {
  const allowed = action === "cancel" ? actorId === p.playerId : actorId === game.organizerId;
  if (!allowed) throw new BookingError("FORBIDDEN");
  if (p.playerId === game.organizerId) throw new BookingError("OWN_GAME");
  assertActive(game, now);
  switch (action) {
    case "approve":
      if (p.status !== "requested") throw new BookingError("INVALID_TRANSITION");
      if (game.confirmedCount >= game.capacity) throw new BookingError("GAME_FULL");
      return { status: "approved", cancelledBy: null };
    case "decline":
      if (p.status !== "requested") throw new BookingError("INVALID_TRANSITION");
      return { status: "declined", cancelledBy: null };
    case "remove":
      if (p.status !== "approved") throw new BookingError("INVALID_TRANSITION");
      return { status: "cancelled", cancelledBy: "organizer" };
    case "cancel":
      if (p.status !== "requested" && p.status !== "approved")
        throw new BookingError("INVALID_TRANSITION");
      return { status: "cancelled", cancelledBy: "player" };
    default:
      throw new BookingError("INVALID_TRANSITION");
  }
}

export function checkCancelGame(game: GameFacts, actorId: string, now: Date): void {
  if (actorId !== game.organizerId) throw new BookingError("FORBIDDEN");
  assertActive(game, now);
}

// Nobody confirmed ever loses a spot to a smaller capacity.
export function checkEditGame(
  game: GameFacts,
  change: { capacity?: number },
  actorId: string,
  now: Date,
): void {
  if (actorId !== game.organizerId) throw new BookingError("FORBIDDEN");
  assertActive(game, now);
  if (change.capacity !== undefined && change.capacity < game.confirmedCount) {
    throw new BookingError("SPOTS_TAKEN");
  }
}

export function checkSchedule(startsAt: Date, endsAt: Date | null, now: Date): void {
  if (startsAt.getTime() <= now.getTime()) throw new BookingError("START_IN_PAST");
  if (endsAt && endsAt.getTime() <= startsAt.getTime()) throw new BookingError("END_BEFORE_START");
}
