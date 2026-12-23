// src/lib/booking/client.ts
// Browser-safe booking client: the only lib/booking module client components call for
// writes. It speaks to OUR /api/v1 over fetch, sending x-squad-csrf and same-origin
// credentials (the httpOnly session cookie rides along). Never imports lib/db.
import { uuidv7 } from "uuidv7";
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

// The Idempotency-Key for one create, kept across its retries. uuidv7 needs only
// crypto.getRandomValues; crypto.randomUUID is missing over plain http.
export const newIdempotencyKey = (): string => uuidv7();

// Every route answers with one object under one key. A 2xx without it did not come from
// our server (a captive portal's page, say), so it fails like no answer at all: a plain
// Error, which gets the generic line and no refresh.
async function send<T>(
  method: "POST" | "PATCH" | "PUT",
  path: string,
  body: unknown,
  key: string,
  headers?: Record<string, string>,
): Promise<{ result: T; status: number }> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-squad-csrf": "1", ...headers },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as
    | ({ error?: { code?: string; message?: string } } & Record<string, unknown>)
    | null;
  if (!res.ok) {
    throw new BookingClientError(
      data?.error?.code ?? "UNEXPECTED",
      res.status,
      data?.error?.message ?? FALLBACK,
    );
  }
  const result = data?.[key];
  if (typeof result !== "object" || result === null) throw new Error("Unexpected response");
  return { result: result as T, status: res.status };
}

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
  async cancelGame(gameId: string): Promise<void> {
    await send("PATCH", `/api/v1/games/${gameId}`, { action: "cancel" }, "game");
  },
  async requestSpot(gameId: string): Promise<{ id: string; status: "requested" }> {
    const path = `/api/v1/games/${gameId}/participations`;
    return (await send<{ id: string; status: "requested" }>("POST", path, {}, "participation"))
      .result;
  },
  async act(
    participationId: string,
    action: ParticipationAction,
  ): Promise<{ id: string; status: ParticipationStatus; cancelledBy: Actor | null }> {
    const path = `/api/v1/participations/${participationId}`;
    type Result = { id: string; status: ParticipationStatus; cancelledBy: Actor | null };
    return (await send<Result>("PATCH", path, { action }, "participation")).result;
  },
  async setSportSkill(sport: SportKey, level: SkillLevel): Promise<void> {
    await send("PUT", `/api/v1/me/sport-skills/${sport}`, { level }, "skill");
  },
};
