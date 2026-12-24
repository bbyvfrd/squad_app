// src/app/api/v1/games/counts/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/booking/reads", () => ({ countOpenGames: vi.fn(), listOpenGames: vi.fn() }));
vi.mock("@/lib/booking/games", () => ({ createGame: vi.fn() }));

import { requireUser } from "@/lib/auth/session";
import { countOpenGames, listOpenGames } from "@/lib/booking/reads";
import { GET as LIST } from "../route";
import { GET } from "./route";

const COUNTS = { total: 3, days: [{ date: "2026-12-23", count: 3 }] };
const url = (query: string) => new Request(`http://localhost/api/v1/games/counts?${query}`);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "u1", email: "u@example.com" });
  vi.mocked(countOpenGames).mockResolvedValue(COUNTS);
  vi.mocked(listOpenGames).mockResolvedValue({ items: [], nextCursor: null });
});

describe("GET /api/v1/games/counts", () => {
  it("takes the filters the list takes", async () => {
    const venue = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
    const query = `sport=padel&city=baku&day=2026-12-26&venue=${venue}&time=night,morning&level=amateur&spots=1&q=%20G%C9%99nclik%20`;
    const asked = {
      sport: "padel",
      city: "baku",
      day: "2026-12-26",
      venue,
      time: ["morning", "night"],
      level: ["amateur"],
      spots: true,
      q: "Gənclik",
    };
    const res = await GET(url(query));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(COUNTS);
    expect(countOpenGames).toHaveBeenCalledWith("u1", asked);
    await LIST(url(query));
    expect(listOpenGames).toHaveBeenCalledWith("u1", asked);
  });
  it.each([
    "sport=cricket",
    "venue=not-an-id",
    "city=",
    "city=%00",
    "day=",
    "day=tomorrow",
    "day=2026-02-30",
    "day=2026-12-26T10:00:00Z",
    "day=0000-01-01", // Postgres has no year 0
    "day=9999-12-31",
    `q=${"a".repeat(81)}`,
    "q=%00",
    "time=",
    "time=noon",
    "time=morning,noon",
    "time=morning,",
    "level=expert",
    "level=beginner,expert",
    "spots=",
    "spots=0",
    "spots=true",
  ])("refuses %s, and so does the list", async (query) => {
    for (const res of [await GET(url(query)), await LIST(url(query))]) {
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({ error: { code: "INVALID_INPUT" } });
    }
    expect(countOpenGames).not.toHaveBeenCalled();
    expect(listOpenGames).not.toHaveBeenCalled();
  });
  it("is 401 without a session", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await GET(url(""))).status).toBe(401);
    expect(countOpenGames).not.toHaveBeenCalled();
  });
});
