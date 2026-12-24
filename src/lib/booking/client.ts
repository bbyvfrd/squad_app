// src/lib/booking/client.ts
// Browser-safe booking client: the only lib/booking module client components call for
// writes. The fetch plumbing is in lib/api/client.ts. Never imports lib/db.
import { send } from "@/lib/api/client";
import type { CreateGameBody, EditGameBody } from "./schemas";
import type {
  Actor,
  ParticipationAction,
  ParticipationStatus,
  SkillLevel,
  SportKey,
} from "./types";

export {
  ApiClientError as BookingClientError,
  apiErrorMessage as bookingErrorMessage,
  attemptWrite,
  newIdempotencyKey,
} from "@/lib/api/client";

export const bookingClient = {
  // `replayed`: this key had already made the game (the server answers 200, not 201).
  async createGame(
    body: CreateGameBody,
    idempotencyKey?: string,
  ): Promise<{ id: string; replayed: boolean }> {
    const headers: Record<string, string> = idempotencyKey
      ? { "idempotency-key": idempotencyKey }
      : {};
    const { result, status } = await send<{ id: string }>(
      "POST",
      "/api/v1/games",
      body,
      "game",
      headers,
    );
    return { id: result.id, replayed: status === 200 };
  },
  // Only what is in `changes` changes.
  async editGame(gameId: string, changes: EditGameBody): Promise<void> {
    await send("PATCH", `/api/v1/games/${gameId}`, { action: "edit", ...changes }, "game");
  },
  async cancelGame(gameId: string): Promise<void> {
    await send("PATCH", `/api/v1/games/${gameId}`, { action: "cancel" }, "game");
  },
  // `waitlistPosition`: the game was full, so the request waits in line.
  async requestSpot(
    gameId: string,
    note = "",
  ): Promise<{ id: string; status: "requested"; waitlistPosition: number | null }> {
    const path = `/api/v1/games/${gameId}/participations`;
    const body = note.trim() ? { note } : {};
    type Result = { id: string; status: "requested"; waitlistPosition: number | null };
    return (await send<Result>("POST", path, body, "participation")).result;
  },
  async act(
    participationId: string,
    action: ParticipationAction,
  ): Promise<{ id: string; status: ParticipationStatus; cancelledBy: Actor | null }> {
    const path = `/api/v1/participations/${participationId}`;
    type Result = { id: string; status: ParticipationStatus; cancelledBy: Actor | null };
    return (await send<Result>("PATCH", path, { action }, "participation")).result;
  },
  // The player saw the change made at `changedAt`.
  async seeChange(participationId: string, changedAt: string): Promise<void> {
    const body = { action: "seen", changedAt };
    await send("PATCH", `/api/v1/participations/${participationId}`, body, "participation");
  },
  async setSportSkill(sport: SportKey, level: SkillLevel): Promise<void> {
    await send("PUT", `/api/v1/me/sport-skills/${sport}`, { level }, "skill");
  },
};
