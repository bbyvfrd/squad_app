// src/app/api/v1/games/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { BookingError } from "@/lib/booking/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/csrf", () => ({ assertBrowserMutation: vi.fn() }));
vi.mock("@/lib/booking/games", () => ({ createGame: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ listOpenGames: vi.fn() }));

import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { createGame } from "@/lib/booking/games";
import { listOpenGames } from "@/lib/booking/reads";
import { GET, POST } from "./route";

const USER = { id: "u1", email: "u@example.com" };
const BODY = {
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  capacity: 14,
};
const post = (body: unknown) =>
  new Request("http://localhost/api/v1/games", {
    method: "POST",
    headers: { "content-type": "application/json", "x-squad-csrf": "1" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue(USER);
});

describe("GET /api/v1/games", () => {
  it("lists open games for the viewer with the sport filter", async () => {
    vi.mocked(listOpenGames).mockResolvedValue({ items: [], nextCursor: null });
    const res = await GET(new Request("http://localhost/api/v1/games?sport=padel"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [], nextCursor: null });
    expect(listOpenGames).toHaveBeenCalledWith("u1", { sport: "padel" });
  });
  it("lists one venue's games", async () => {
    vi.mocked(listOpenGames).mockResolvedValue({ items: [], nextCursor: null });
    const venue = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    const res = await GET(new Request(`http://localhost/api/v1/games?venue=${venue}`));
    expect(res.status).toBe(200);
    expect(listOpenGames).toHaveBeenCalledWith("u1", { venue });
  });
  it("rejects a malformed venue with 400", async () => {
    const res = await GET(new Request("http://localhost/api/v1/games?venue=not-an-id"));
    expect(res.status).toBe(400);
    expect(listOpenGames).not.toHaveBeenCalled();
  });
  it("rejects an unknown sport with 400", async () => {
    const res = await GET(new Request("http://localhost/api/v1/games?sport=cricket"));
    expect(res.status).toBe(400);
    expect(listOpenGames).not.toHaveBeenCalled();
  });
  it("takes a limit from 1 to 20", async () => {
    vi.mocked(listOpenGames).mockResolvedValue({ items: [], nextCursor: null });
    const get = (limit: string) => GET(new Request(`http://localhost/api/v1/games?limit=${limit}`));
    for (const limit of [1, 5, 20]) {
      expect((await get(String(limit))).status).toBe(200);
      expect(listOpenGames).toHaveBeenLastCalledWith("u1", { limit });
    }
    vi.mocked(listOpenGames).mockClear();
    for (const limit of ["0", "21", "-5", "2.5", "1e1", "five", ""]) {
      expect((await get(limit)).status, limit).toBe(400);
    }
    expect(listOpenGames).not.toHaveBeenCalled();
  });
  it("is 401 without a session", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(new Request("http://localhost/api/v1/games"))).status).toBe(401);
  });
});

describe("POST /api/v1/games", () => {
  it("creates a game and returns 201 with its id", async () => {
    vi.mocked(createGame).mockResolvedValue({ id: "g1", existing: false });
    const res = await POST(post(BODY));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ game: { id: "g1" } });
    expect(createGame).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ title: "Tuesday Pickup", capacity: 14, endsAt: null }),
      undefined,
    );
  });
  it("says when the picked venue was removed", async () => {
    vi.mocked(createGame).mockRejectedValue(new BookingError("VENUE_GONE"));
    const res = await POST(post({ ...BODY, venueId: "0198f1b2-7c3a-7d4e-8f00-123456789abc" }));
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: {
        code: "VENUE_GONE",
        message: "That venue was removed. Pick another or type a place.",
      },
    });
  });
  it("runs the CSRF gate before writing", async () => {
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    expect((await POST(post(BODY))).status).toBe(403);
    expect(createGame).not.toHaveBeenCalled();
  });
  it("hands the CSRF gate the request and its real context", async () => {
    vi.mocked(createGame).mockResolvedValue({ id: "g1", existing: false });
    const plain = post(BODY);
    await POST(plain);
    expect(assertBrowserMutation).toHaveBeenCalledWith(plain, {
      bearerVerified: false,
      hasAuthCookie: false,
    });
    const both = new Request("http://localhost/api/v1/games", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer x",
        cookie: "sb-ref-auth-token=abc",
      },
      body: JSON.stringify(BODY),
    });
    await POST(both);
    expect(assertBrowserMutation).toHaveBeenLastCalledWith(both, {
      bearerVerified: true,
      hasAuthCookie: true,
    });
  });
  it("returns 400 for a bad body and for non JSON", async () => {
    expect((await POST(post({ ...BODY, capacity: 1 }))).status).toBe(400);
    expect((await POST(post("not json"))).status).toBe(400);
    // values Postgres would refuse with a 500
    for (const bad of [{ title: "a\u0000b" }, { startsAt: "9999-12-31T23:59:59-12:00" }]) {
      const res = await POST(post({ ...BODY, ...bad }));
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_INPUT" } });
    }
    expect(createGame).not.toHaveBeenCalled();
  });
  const GAME_ID = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
  const keyed = (key: string, body: unknown = BODY) => {
    const req = post(body);
    req.headers.set("idempotency-key", key);
    return req;
  };
  it("passes the Idempotency-Key on and answers 201 for a new game", async () => {
    vi.mocked(createGame).mockResolvedValue({ id: GAME_ID, existing: false });
    const res = await POST(keyed(GAME_ID));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ game: { id: GAME_ID } });
    expect(createGame).toHaveBeenCalledWith("u1", expect.anything(), GAME_ID);
  });
  it("answers 200 with the same shape for a replay", async () => {
    vi.mocked(createGame).mockResolvedValue({ id: GAME_ID, existing: true });
    const res = await POST(keyed(GAME_ID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ game: { id: GAME_ID } });
  });
  it.each(["", "abc", `${GAME_ID}0`])(
    "rejects the key %j with 400 before any write",
    async (key) => {
      const res = await POST(keyed(key));
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_INPUT" } });
      expect(createGame).not.toHaveBeenCalled();
    },
  );
  it("checks auth and CSRF before the key", async () => {
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    expect((await POST(keyed("abc"))).status).toBe(403);
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await POST(keyed("abc"))).status).toBe(401);
  });
  it("maps domain errors", async () => {
    vi.mocked(createGame).mockRejectedValue(new BookingError("START_IN_PAST"));
    const res = await POST(post(BODY));
    expect(res.status).toBe(422);
    await expect(res.json()).resolves.toEqual({
      error: { code: "START_IN_PAST", message: "Start time is in the past." },
    });
  });
});
