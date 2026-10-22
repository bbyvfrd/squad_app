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
  it("rejects an unknown sport with 400", async () => {
    const res = await GET(new Request("http://localhost/api/v1/games?sport=cricket"));
    expect(res.status).toBe(400);
    expect(listOpenGames).not.toHaveBeenCalled();
  });
  it("is 401 without a session", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(new Request("http://localhost/api/v1/games"))).status).toBe(401);
  });
});

describe("POST /api/v1/games", () => {
  it("creates a game and returns 201 with its id", async () => {
    vi.mocked(createGame).mockResolvedValue({ id: "g1" });
    const res = await POST(post(BODY));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ game: { id: "g1" } });
    expect(createGame).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ title: "Tuesday Pickup", capacity: 14, endsAt: null }),
    );
  });
  it("runs the CSRF gate before writing", async () => {
    vi.mocked(assertBrowserMutation).mockImplementation(() => {
      throw new AuthError("CSRF", 403);
    });
    expect((await POST(post(BODY))).status).toBe(403);
    expect(createGame).not.toHaveBeenCalled();
  });
  it("hands the CSRF gate the request and its real context", async () => {
    vi.mocked(createGame).mockResolvedValue({ id: "g1" });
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
    expect(createGame).not.toHaveBeenCalled();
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
