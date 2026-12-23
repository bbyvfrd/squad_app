// src/lib/booking/client.ts
// Browser-safe booking client: the only lib/booking module client components call for
// writes. It speaks to OUR /api/v1 over fetch, sending x-squad-csrf and same-origin
// credentials (the httpOnly session cookie rides along). Never imports lib/db.
import type { CreateGameBody } from "./schemas";
import type {
  Actor,
  ParticipationAction,
  ParticipationStatus,
  SkillLevel,
  SportKey,
} from "./types";

const FALLBACK = "Something went wrong. Try again.";

export class BookingClientError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "BookingClientError";
  }
}

// The toast or alert copy for a failed write. Anything that is not our envelope (an
// offline fetch rejects with a TypeError) gets the generic line.
export const bookingErrorMessage = (err: unknown): string =>
  err instanceof BookingClientError ? err.message : FALLBACK;

// Runs a write and says what the screen should do next: the error line to show, if any,
// and whether to router.refresh(). Refresh only when the server answered (success, or
// an error envelope, so the page may be stale). With the network down a refresh turns
// into a hard navigation, which loses the message and the app.
export async function attemptWrite(
  write: () => Promise<unknown>,
): Promise<{ error: string | null; refresh: boolean }> {
  try {
    await write();
    return { error: null, refresh: true };
  } catch (err) {
    return { error: bookingErrorMessage(err), refresh: err instanceof BookingClientError };
  }
}

async function send<T>(method: "POST" | "PATCH" | "PUT", path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-squad-csrf": "1" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;
  if (!res.ok) {
    throw new BookingClientError(
      data?.error?.code ?? "UNEXPECTED",
      res.status,
      data?.error?.message ?? FALLBACK,
    );
  }
  return data as T;
}

export const bookingClient = {
  async createGame(body: CreateGameBody): Promise<{ id: string }> {
    const { game } = await send<{ game: { id: string } }>("POST", "/api/v1/games", body);
    return game;
  },
  async cancelGame(gameId: string): Promise<void> {
    await send("PATCH", `/api/v1/games/${gameId}`, { action: "cancel" });
  },
  async requestSpot(gameId: string): Promise<{ id: string; status: "requested" }> {
    const { participation } = await send<{ participation: { id: string; status: "requested" } }>(
      "POST",
      `/api/v1/games/${gameId}/participations`,
      {},
    );
    return participation;
  },
  async act(
    participationId: string,
    action: ParticipationAction,
  ): Promise<{ id: string; status: ParticipationStatus; cancelledBy: Actor | null }> {
    const { participation } = await send<{
      participation: { id: string; status: ParticipationStatus; cancelledBy: Actor | null };
    }>("PATCH", `/api/v1/participations/${participationId}`, { action });
    return participation;
  },
  async setSportSkill(sport: SportKey, level: SkillLevel): Promise<void> {
    await send("PUT", `/api/v1/me/sport-skills/${sport}`, { level });
  },
};
